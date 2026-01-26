/**
 * TDD Tests for Receipt Upload API
 */

// @vitest-environment node

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReceiptJobRepository } from '@/lib/receipt/receipt-job-repository';
import { POST } from '../receipts/upload/route';
import type { NextRequest } from 'next/server';

function makeRequest(url: string, formData: FormData, headers?: Record<string, string>): NextRequest {
    // Avoid relying on NextRequest multipart parsing in tests.
    const headersMap = new Map(Object.entries(headers || {}));
    return {
        url,
        method: 'POST',
        nextUrl: { pathname: new URL(url).pathname },
        formData: async () => formData,
        headers: {
            get: (key: string) => headersMap.get(key) || null,
        },
    } as unknown as NextRequest;
}

// Magic byte prefixes for file type validation
const MAGIC_BYTES = {
    jpeg: new Uint8Array([0xFF, 0xD8, 0xFF]),
    pdf: new Uint8Array([0x25, 0x50, 0x44, 0x46]), // %PDF
    png: new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
};

function createMockFile(name: string, type: string, content = 'test content'): File {
    let prefix: Uint8Array;
    if (type === 'image/jpeg') {
        prefix = MAGIC_BYTES.jpeg;
    } else if (type === 'application/pdf') {
        prefix = MAGIC_BYTES.pdf;
    } else if (type === 'image/png') {
        prefix = MAGIC_BYTES.png;
    } else {
        prefix = new Uint8Array([]);
    }
    const textBytes = new TextEncoder().encode(content);
    const combined = new Uint8Array(prefix.length + textBytes.length);
    combined.set(prefix, 0);
    combined.set(textBytes, prefix.length);
    return new File([combined], name, { type });
}

// Mock dependencies
vi.mock('@/lib/api-utils', () => ({
    getAuthUser: vi.fn(),
    ApiErrors: {
        unauthorized: () => new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
        validation: (msg: string) => new Response(JSON.stringify({ error: msg }), { status: 400 }),
        internal: () => new Response(JSON.stringify({ error: 'Internal error' }), { status: 500 }),
    },
    getRequestId: () => 'test-request-id',
    attachRequestId: (res: Response) => res,
}));

vi.mock('@/lib/rate-limit', () => ({
    checkRateLimit: vi.fn().mockResolvedValue({
        success: true,
        headers: new Map(),
    }),
    RateLimitConfig: { mutation: {} },
    rateLimitedResponse: () => new Response(JSON.stringify({ error: 'Rate limited' }), { status: 429 }),
}));

vi.mock('@/lib/logger', () => ({
    logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/llm/rate-limiter', () => ({
    checkLLMRateLimit: vi.fn().mockResolvedValue({ allowed: true, retryAfterMs: undefined }),
    enforceRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/llm/cost-tracker', () => ({
    checkBudgetBeforeCall: vi.fn().mockResolvedValue(undefined),
    checkAndRecordUsage: vi.fn().mockResolvedValue(undefined),
    getDailyBudget: vi.fn(),
}));

vi.mock('@/lib/receipt/receipt-cache', () => ({
    getCachedExtraction: vi.fn().mockResolvedValue({ hash: 'mockhash', cached: null }),
    cacheExtraction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/receipt/receipt-job-repository', () => ({
    createReceiptJobRepository: vi.fn(),
}));

vi.mock('@/lib/receipt/receipt-storage', () => ({
    storeReceiptBytes: vi.fn(),
}));

// Mock idempotency service
const mockIdempotencyStore = new Map<string, { response: unknown; createdAt: Date }>();
const mockIdempotencyLocks = new Set<string>();
vi.mock('@/lib/idempotency', () => ({
    getUploadIdempotencyService: vi.fn().mockReturnValue({
        check: vi.fn().mockImplementation(async (userId: string, key: string) => {
            const compositeKey = `${userId}:${key}`;
            const record = mockIdempotencyStore.get(compositeKey);
            if (!record) return null;
            return { key, userId, response: record.response, createdAt: record.createdAt };
        }),
        store: vi.fn().mockImplementation(async (userId: string, key: string, response: unknown) => {
            const compositeKey = `${userId}:${key}`;
            mockIdempotencyStore.set(compositeKey, { response, createdAt: new Date() });
        }),
        acquireLock: vi.fn().mockImplementation(async (userId: string, key: string) => {
            const compositeKey = `${userId}:${key}`;
            if (mockIdempotencyLocks.has(compositeKey)) return false;
            mockIdempotencyLocks.add(compositeKey);
            return true;
        }),
        releaseLock: vi.fn().mockImplementation(async (userId: string, key: string) => {
            const compositeKey = `${userId}:${key}`;
            mockIdempotencyLocks.delete(compositeKey);
        }),
    }),
}));

describe('Receipt Upload API', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should return 401 if not authenticated', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue(null);

        const formData = new FormData();
        formData.append('file', new Blob(['test'], { type: 'image/jpeg' }), 'test.jpg');

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        expect(response.status).toBe(401);
    });

    it('should return 400 if no file provided', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const formData = new FormData();

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        expect(response.status).toBe(400);

        const body = await response.json();
        expect(body.error).toContain('No file');
    });

    it('should return 400 for invalid file type', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const formData = new FormData();
        formData.append('file', new Blob(['test'], { type: 'text/plain' }), 'test.txt');

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        expect(response.status).toBe(400);

        const body = await response.json();
        expect(body.error).toContain('Invalid file type');
    });

    it('should process valid image upload', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const formData = new FormData();
        const file = createMockFile('receipt.jpg', 'image/jpeg', 'test image content');
        formData.append('file', file);
        formData.append('type', 'SALES_TAX');

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        const body = await response.json();
        
        // Debug: log the response if not 200
        if (response.status !== 200) {
            console.log('Upload failed:', body);
        }
        
        expect(response.status).toBe(200);
        expect(body.success).toBe(true);
        expect(body.data.filename).toMatch(/^\d{4}-\d{2}-\d{2}.*\.jpg$/);
        expect(body.data.storagePath).toContain('receipts/user-1/SALES_TAX');
    });

    it('should process OCR text when provided', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const formData = new FormData();
        const file = createMockFile('receipt.jpg', 'image/jpeg', 'test');
        formData.append('file', file);
        formData.append('ocrText', 'WALMART\nGroceries $25.00\nTAX $2.00\nTOTAL $27.00\n03/15/2024');
        formData.append('type', 'SALES_TAX');

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        expect(response.status).toBe(200);

        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.data.extracted.merchant).toBe('WALMART');
        expect(body.data.extracted.tax).toBe(2.0);
        expect(body.data.extracted.total).toBe(27.0);
    });

    it('does not check LLM rate limits when OCR confidence is high', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const { checkLLMRateLimit } = await import('@/lib/llm/rate-limiter');

        const formData = new FormData();
        const file = createMockFile('receipt.jpg', 'image/jpeg', 'test');
        formData.append('file', file);
        formData.append('ocrText', 'CLEAR TEXT TOTAL $12.34');
        formData.append('ocrConfidence', '0.95');

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        expect(response.status).toBe(200);
        expect(vi.mocked(checkLLMRateLimit)).not.toHaveBeenCalled();
    });

    it('should fall back to LLM when OCR confidence is low', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const originalKey = process.env.ANTHROPIC_API_KEY;
        process.env.ANTHROPIC_API_KEY = 'test-key';

        const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => ({
                content: [
                    {
                        type: 'text',
                        text: JSON.stringify({
                            merchant: 'Cafe Nero',
                            date: '2024-03-12',
                            subtotal: 18.0,
                            tax: 1.5,
                            total: 19.5,
                            items: [{ description: 'Latte', quantity: 2, unitPrice: 5.0, total: 10.0 }],
                            confidence: 0.9,
                        }),
                    },
                ],
                usage: { input_tokens: 120, output_tokens: 80 },
            }),
        } as Response);

        const formData = new FormData();
        const file = createMockFile('receipt.jpg', 'image/jpeg', 'test image content');
        formData.append('file', file);
        formData.append('ocrText', 'blurry text with no totals');
        formData.append('ocrConfidence', '0.2');

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(fetchSpy).toHaveBeenCalled();
        expect(body.data.extracted.merchant).toBe('Cafe Nero');
        expect(body.data.extracted.total).toBe(19.5);

        fetchSpy.mockRestore();
        process.env.ANTHROPIC_API_KEY = originalKey;
    });

    it('should generate invoice-organizer formatted filename', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const formData = new FormData();
        const file = createMockFile('receipt.pdf', 'application/pdf', 'test');
        formData.append('file', file);
        formData.append('ocrText', 'TARGET\nShopping $100.00\nTAX $8.25\nTOTAL $108.25\n03/20/2024');

        const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

        const response = await POST(request);
        expect(response.status).toBe(200);
        
        const body = await response.json();

        // Filename should follow invoice-organizer format
        expect(body.data.filename).toMatch(/^\d{4}-\d{2}-\d{2} TARGET - Receipt.*\.pdf$/);
    });

    it('should queue async uploads and persist bytes', async () => {
        const { getAuthUser } = await import('@/lib/api-utils');
        vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

        const { createReceiptJobRepository } = await import('@/lib/receipt/receipt-job-repository');
        const { storeReceiptBytes } = await import('@/lib/receipt/receipt-storage');

        const create = vi.fn().mockResolvedValue({
            id: 'job-1',
            status: 'QUEUED',
            originalName: 'receipt.jpg',
        });
        vi.mocked(createReceiptJobRepository).mockReturnValue({ create } as unknown as ReceiptJobRepository);
        vi.mocked(storeReceiptBytes).mockResolvedValue(undefined);

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-03-15T12:00:00Z'));

        const formData = new FormData();
        const file = createMockFile('receipt.jpg', 'image/jpeg', 'async test');
        formData.append('file', file);
        formData.append('type', 'SALES_TAX');

        const request = makeRequest('http://localhost:3000/api/receipts/upload?async=1', formData);

        const response = await POST(request);
        const body = await response.json();

        expect(response.status).toBe(202);
        expect(body.success).toBe(true);
        expect(body.async).toBe(true);
        expect(body.job.id).toBe('job-1');
        expect(create).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: 'user-1',
                storagePath: 'receipts/user-1/SALES_TAX/2024-03-15 Unknown - Receipt.jpg',
            })
        );
        expect(storeReceiptBytes).toHaveBeenCalledWith(
            'receipts/user-1/SALES_TAX/2024-03-15 Unknown - Receipt.jpg',
            expect.anything()
        );
        const storedBytes = vi.mocked(storeReceiptBytes).mock.calls[0]?.[1];
        expect(storedBytes).toBeTruthy();
        expect(typeof storedBytes.byteLength).toBe('number');
        expect(storedBytes.byteLength).toBeGreaterThan(0);

        vi.useRealTimers();
    });

    describe('Idempotency', () => {
        beforeEach(() => {
            mockIdempotencyStore.clear();
            mockIdempotencyLocks.clear();
        });

        it('should process normally when no idempotency key is provided', async () => {
            const { getAuthUser } = await import('@/lib/api-utils');
            vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

            const formData = new FormData();
            const file = createMockFile('receipt.jpg', 'image/jpeg', 'test content');
            formData.append('file', file);

            const request = makeRequest('http://localhost:3000/api/receipts/upload', formData);

            const response = await POST(request);
            expect(response.status).toBe(200);

            const body = await response.json();
            expect(body.success).toBe(true);
        });

        it('should store response when idempotency key is provided', async () => {
            const { getAuthUser } = await import('@/lib/api-utils');
            vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

            const formData = new FormData();
            const file = createMockFile('receipt.jpg', 'image/jpeg', 'test content');
            formData.append('file', file);

            const idempotencyKey = 'unique-key-123';
            const request = makeRequest(
                'http://localhost:3000/api/receipts/upload',
                formData,
                { 'X-Idempotency-Key': idempotencyKey }
            );

            const response = await POST(request);
            expect(response.status).toBe(200);

            // Verify the response was stored (key is scoped by userId)
            expect(mockIdempotencyStore.has(`user-1:${idempotencyKey}`)).toBe(true);
            const stored = mockIdempotencyStore.get(`user-1:${idempotencyKey}`);
            expect(stored?.response).toMatchObject({
                body: { success: true },
                status: 200,
            });
        });

        it('should return cached response for duplicate idempotency key', async () => {
            const { getAuthUser } = await import('@/lib/api-utils');
            vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

            const idempotencyKey = 'duplicate-key-456';

            // Pre-populate the idempotency store with a cached response
            const cachedBody = {
                success: true,
                async: false,
                data: {
                    filename: 'cached-file.jpg',
                    storagePath: 'cached/path',
                    originalName: 'original.jpg',
                    size: 1234,
                    type: 'image/jpeg',
                    base64Preview: 'abc...',
                    extracted: null,
                },
            };
            mockIdempotencyStore.set(`user-1:${idempotencyKey}`, {
                response: { body: cachedBody, status: 200 },
                createdAt: new Date(),
            });

            const formData = new FormData();
            const file = createMockFile('different-receipt.jpg', 'image/jpeg', 'different content');
            formData.append('file', file);

            const request = makeRequest(
                'http://localhost:3000/api/receipts/upload',
                formData,
                { 'X-Idempotency-Key': idempotencyKey }
            );

            const response = await POST(request);
            expect(response.status).toBe(200);

            // Should return the cached response, not process the new file
            const body = await response.json();
            expect(body.data.filename).toBe('cached-file.jpg');
            expect(body.data.storagePath).toBe('cached/path');

            // Should have the replay header
            expect(response.headers.get('X-Idempotent-Replayed')).toBe('true');
        });

        it('should return 409 for duplicate in-flight idempotency key', async () => {
            const { getAuthUser } = await import('@/lib/api-utils');
            vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

            const idempotencyKey = 'in-flight-key';
            mockIdempotencyLocks.add(`user-1:${idempotencyKey}`);

            const formData = new FormData();
            const file = createMockFile('receipt.jpg', 'image/jpeg', 'test content');
            formData.append('file', file);

            const request = makeRequest(
                'http://localhost:3000/api/receipts/upload',
                formData,
                { 'X-Idempotency-Key': idempotencyKey }
            );

            const response = await POST(request);
            expect(response.status).toBe(409);

            const body = await response.json();
            expect(body).toMatchObject({
                error: 'Request already in progress',
                code: 'DUPLICATE_REQUEST_IN_FLIGHT',
            });

            const { storeReceiptBytes } = await import('@/lib/receipt/receipt-storage');
            expect(vi.mocked(storeReceiptBytes)).not.toHaveBeenCalled();
        });

        it('should store response for async uploads with idempotency key', async () => {
            const { getAuthUser } = await import('@/lib/api-utils');
            vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

            const { createReceiptJobRepository } = await import('@/lib/receipt/receipt-job-repository');
            const { storeReceiptBytes } = await import('@/lib/receipt/receipt-storage');

            const create = vi.fn().mockResolvedValue({
                id: 'async-job-1',
                status: 'QUEUED',
                originalName: 'receipt.jpg',
            });
            vi.mocked(createReceiptJobRepository).mockReturnValue({ create } as unknown as ReceiptJobRepository);
            vi.mocked(storeReceiptBytes).mockResolvedValue(undefined);

            const formData = new FormData();
            const file = createMockFile('receipt.jpg', 'image/jpeg', 'async test');
            formData.append('file', file);

            const idempotencyKey = 'async-key-789';
            const request = makeRequest(
                'http://localhost:3000/api/receipts/upload?async=1',
                formData,
                { 'X-Idempotency-Key': idempotencyKey }
            );

            const response = await POST(request);
            expect(response.status).toBe(202);

            // Verify the response was stored (key is scoped by userId)
            expect(mockIdempotencyStore.has(`user-1:${idempotencyKey}`)).toBe(true);
            const stored = mockIdempotencyStore.get(`user-1:${idempotencyKey}`);
            expect(stored?.response).toMatchObject({
                body: { success: true, async: true },
                status: 202,
            });
        });

        it('should return cached async response for duplicate key', async () => {
            const { getAuthUser } = await import('@/lib/api-utils');
            vi.mocked(getAuthUser).mockResolvedValue({ id: 'user-1', email: 'test@test.com', name: 'Test' });

            const idempotencyKey = 'async-duplicate-key';

            // Pre-populate with a cached async response
            const cachedBody = {
                success: true,
                async: true,
                job: {
                    id: 'cached-job-id',
                    status: 'QUEUED',
                    originalName: 'cached.jpg',
                    pollUrl: '/api/receipts/jobs/cached-job-id',
                },
            };
            mockIdempotencyStore.set(`user-1:${idempotencyKey}`, {
                response: { body: cachedBody, status: 202 },
                createdAt: new Date(),
            });

            const formData = new FormData();
            const file = createMockFile('new-receipt.jpg', 'image/jpeg', 'new content');
            formData.append('file', file);

            const request = makeRequest(
                'http://localhost:3000/api/receipts/upload?async=1',
                formData,
                { 'X-Idempotency-Key': idempotencyKey }
            );

            const response = await POST(request);
            expect(response.status).toBe(202);

            const body = await response.json();
            expect(body.job.id).toBe('cached-job-id');
            expect(response.headers.get('X-Idempotent-Replayed')).toBe('true');
        });
    });
});
