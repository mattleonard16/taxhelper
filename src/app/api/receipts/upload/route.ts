/**
 * Receipt Upload API Endpoint
 * Handles receipt image/PDF uploads with OCR processing
 * POST /api/receipts/upload
 * 
 * Query params:
 * - async=1: Queue for background processing, return job ID immediately
 *   (default: false, process synchronously)
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, ApiErrors, getRequestId, attachRequestId } from '@/lib/api-utils';
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from '@/lib/rate-limit';
import { LLMBudgetExceededError, LLMRateLimitError } from '@/lib/llm/errors';
import { logger } from '@/lib/logger';
import { generateReceiptFilename, generateStoragePath, isValidReceiptFile, getFileExtension, getExtensionFromMimeType, arrayBufferToBase64 } from '@/lib/receipt/receipt-utils';
import { summarizeReceiptItems } from '@/lib/receipt/receipt-ocr';
import { extractReceiptData } from '@/lib/receipt/receipt-extraction';
import { createReceiptJobRepository } from '@/lib/receipt/receipt-job-repository';
import { storeReceiptBytes } from '@/lib/receipt/receipt-storage';
import { TransactionType, TransactionTypeSchema } from '@/lib/schemas';
import { getUploadIdempotencyService } from '@/lib/idempotency';

// Magic byte signatures for file type validation
const MAGIC_BYTES: Record<string, number[][]> = {
    'application/pdf': [[0x25, 0x50, 0x44, 0x46]], // %PDF
    'image/jpeg': [[0xFF, 0xD8, 0xFF]],
    'image/png': [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
    'image/gif': [[0x47, 0x49, 0x46, 0x38, 0x37, 0x61], [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]], // GIF87a, GIF89a
    'image/webp': [[0x52, 0x49, 0x46, 0x46]], // RIFF (WebP container)
    'image/heic': [[0x00, 0x00, 0x00]], // ftyp box (variable offset)
};

// Lock TTL for idempotency: LLM timeout (60s) + file processing buffer (60s)
const UPLOAD_LOCK_TTL_SECONDS = 120;

function validateMagicBytes(bytes: ArrayBuffer, mimeType: string): boolean {
    const uint8 = new Uint8Array(bytes);
    const signatures = MAGIC_BYTES[mimeType];

    // HEIC/HEIF has ftyp box at variable offset, check for 'ftyp' at offset 4
    if (mimeType === 'image/heic') {
        return uint8.length > 11 &&
            uint8[4] === 0x66 && uint8[5] === 0x74 &&
            uint8[6] === 0x79 && uint8[7] === 0x70; // 'ftyp'
    }

    if (!signatures) {
        // Unknown type, skip magic byte check but continue with other validations
        return true;
    }

    return signatures.some(sig =>
        sig.every((byte, i) => uint8[i] === byte)
    );
}

export async function POST(request: NextRequest) {
    const requestId = getRequestId(request);
    let userId: string | undefined;

    try {
        const user = await getAuthUser();
        if (!user) {
            return attachRequestId(ApiErrors.unauthorized(), requestId);
        }
        userId = user.id;

        // Rate limiting for file uploads
        const rateLimitResult = await checkRateLimit(user.id, RateLimitConfig.mutation);
        if (!rateLimitResult.success) {
            return attachRequestId(rateLimitedResponse(rateLimitResult), requestId);
        }

        // Check for idempotency key - if present and we have a stored response, return it
        const idempotencyKey = request.headers.get('X-Idempotency-Key');
        const idempotencyService = getUploadIdempotencyService();
        let lockAcquired = false;

        if (idempotencyKey) {
            // Check for existing cached response (scoped by userId)
            const existingRecord = await idempotencyService.check(userId, idempotencyKey);
            if (existingRecord) {
                logger.info('Returning cached idempotent response', {
                    requestId,
                    userId,
                    idempotencyKey,
                });
                const cachedResponse = existingRecord.response as {
                    body: unknown;
                    status: number;
                };
                const response = NextResponse.json(cachedResponse.body, {
                    status: cachedResponse.status,
                });
                rateLimitResult.headers.forEach((value, key) => {
                    response.headers.set(key, value);
                });
                response.headers.set('X-Request-Id', requestId);
                response.headers.set('X-Idempotent-Replayed', 'true');
                return response;
            }

            // Try to acquire lock to prevent duplicate in-flight processing
            // Use explicit TTL longer than LLM timeout to prevent lock expiring mid-processing
            lockAcquired = await idempotencyService.acquireLock(userId, idempotencyKey, UPLOAD_LOCK_TTL_SECONDS);
            if (!lockAcquired) {
                logger.warn('Idempotency lock acquisition failed - duplicate request in flight', {
                    requestId,
                    userId,
                    idempotencyKey,
                });
                return attachRequestId(
                    NextResponse.json(
                        {
                            error: 'Request already in progress',
                            code: 'DUPLICATE_REQUEST_IN_FLIGHT',
                        },
                        { status: 409 }
                    ),
                    requestId
                );
            }
        }

        try {
            if (idempotencyKey) {
                const existingRecord = await idempotencyService.check(userId, idempotencyKey);
                if (existingRecord) {
                    logger.info('Returning cached idempotent response after lock acquisition', {
                        requestId,
                        userId,
                        idempotencyKey,
                    });
                    const cachedResponse = existingRecord.response as {
                        body: unknown;
                        status: number;
                    };
                    const response = NextResponse.json(cachedResponse.body, {
                        status: cachedResponse.status,
                    });
                    rateLimitResult.headers.forEach((value, key) => {
                        response.headers.set(key, value);
                    });
                    response.headers.set('X-Request-Id', requestId);
                    response.headers.set('X-Idempotent-Replayed', 'true');
                    return response;
                }
            }
            // Check for async mode
            const { searchParams } = new URL(request.url);
            const asyncMode = searchParams.get('async') === '1' || searchParams.get('async') === 'true';

            // Parse multipart form data
            const formData = await request.formData();
            const file = formData.get('file') as File | null;
            const ocrTextValue = formData.get('ocrText');
            const ocrText = typeof ocrTextValue === 'string' ? ocrTextValue : null;
            const ocrConfidenceValue = formData.get('ocrConfidence');
            const typeValue = formData.get('type');
            let transactionType: TransactionType = 'OTHER';
            if (typeof typeValue === 'string' && typeValue.trim() !== '') {
                const parsedType = TransactionTypeSchema.safeParse(typeValue);
                if (!parsedType.success) {
                    return attachRequestId(
                        ApiErrors.validation('Invalid transaction type'),
                        requestId
                    );
                }
                transactionType = parsedType.data;
            }

            if (!file) {
                return attachRequestId(
                    ApiErrors.validation('No file provided'),
                    requestId
                );
            }

            // Validate file type (check both filename and MIME type)
            if (!isValidReceiptFile(file.name, file.type)) {
                return attachRequestId(
                    ApiErrors.validation('Invalid file type. Supported: PDF, JPG, PNG, GIF, WebP, HEIC'),
                    requestId
                );
            }

            // File size limit (10MB)
            const maxSize = 10 * 1024 * 1024;
            if (file.size > maxSize) {
                return attachRequestId(
                    ApiErrors.validation('File too large. Maximum size is 10MB'),
                    requestId
                );
            }

            const ocrConfidence = typeof ocrConfidenceValue === 'string'
                ? parseFloat(ocrConfidenceValue)
                : null;

            // Convert file to bytes once for OCR/LLM processing and storage
            const bytes = await file.arrayBuffer();

            // Validate magic bytes to prevent spoofed MIME types
            if (!validateMagicBytes(bytes, file.type)) {
                return attachRequestId(
                    ApiErrors.validation('File content does not match declared type'),
                    requestId
                );
            }

            // Generate storage path first (needed for both modes)
            const extension = getFileExtension(file.name) || getExtensionFromMimeType(file.type);
            const tempFilename = generateReceiptFilename({
                date: new Date(),
                vendor: null,
                description: null,
                extension,
            });
            const storagePath = generateStoragePath({
                userId: user.id,
                category: transactionType,
                filename: tempFilename,
            });

            // Async mode: create job and return immediately
            if (asyncMode) {
                const repository = createReceiptJobRepository();

                try {
                    await storeReceiptBytes(storagePath, bytes);
                } catch (error) {
                    logger.error('Failed to persist receipt bytes', {
                        requestId,
                        userId,
                        storagePath,
                        error,
                    });
                    return attachRequestId(ApiErrors.internal(), requestId);
                }

                const job = await repository.create({
                    userId: user.id,
                    originalName: file.name,
                    mimeType: file.type,
                    fileSize: file.size,
                    storagePath,
                    ocrText,
                    ocrConfidence,
                });

                const responseBody = {
                    success: true,
                    async: true,
                    job: {
                        id: job.id,
                        status: job.status,
                        originalName: job.originalName,
                        pollUrl: `/api/receipts/jobs/${job.id}`,
                    },
                };

                // Store the response for idempotency if key was provided
                if (idempotencyKey) {
                    await idempotencyService.store(userId, idempotencyKey, {
                        body: responseBody,
                        status: 202,
                    });
                }

                const response = NextResponse.json(responseBody, { status: 202 }); // 202 Accepted

                rateLimitResult.headers.forEach((value, key) => {
                    response.headers.set(key, value);
                });
                response.headers.set('X-Request-Id', requestId);

                logger.info('Receipt job queued', {
                    requestId,
                    userId,
                    jobId: job.id,
                    originalName: file.name,
                    idempotencyKey: idempotencyKey || undefined,
                });

                return response;
            }

            // Sync mode: process immediately (existing behavior)
            const extractedData = await extractReceiptData({
                ocrText,
                ocrConfidence,
                image: bytes,
                mimeType: file.type,
                requestId,
                userId,
            });

            // Generate standardized filename with extracted data
            const description = extractedData ? summarizeReceiptItems(extractedData.items) : null;
            const filename = generateReceiptFilename({
                date: extractedData?.date ? new Date(extractedData.date) : new Date(),
                vendor: extractedData?.merchant,
                description,
                extension,
            });

            // Generate final storage path
            const finalStoragePath = generateStoragePath({
                userId: user.id,
                category: transactionType,
                filename,
            });

            try {
                await storeReceiptBytes(finalStoragePath, bytes);
            } catch (error) {
                logger.error('Failed to persist receipt bytes', {
                    requestId,
                    userId,
                    storagePath: finalStoragePath,
                    error,
                });
                return attachRequestId(ApiErrors.internal(), requestId);
            }

            // Convert file to base64 for storage (in production, use cloud storage)
            const base64 = arrayBufferToBase64(bytes);

            const responseBody = {
                success: true,
                async: false,
                data: {
                    filename,
                    storagePath: finalStoragePath,
                    originalName: file.name,
                    size: file.size,
                    type: file.type,
                    base64Preview: base64.substring(0, 100) + '...', // Preview only
                    extracted: extractedData,
                },
            };

            // Store the response for idempotency if key was provided
            if (idempotencyKey) {
                await idempotencyService.store(userId, idempotencyKey, {
                    body: responseBody,
                    status: 200,
                });
            }

            const response = NextResponse.json(responseBody);

            rateLimitResult.headers.forEach((value, key) => {
                response.headers.set(key, value);
            });
            response.headers.set('X-Request-Id', requestId);

            return response;
        } finally {
            // Release the idempotency lock if we acquired one
            if (idempotencyKey && lockAcquired) {
                try {
                    await idempotencyService.releaseLock(userId, idempotencyKey);
                } catch (releaseError) {
                    logger.warn('Failed to release idempotency lock', {
                        requestId,
                        userId,
                        idempotencyKey,
                        error: releaseError,
                    });
                }
            }
        }
    } catch (error) {
        // Handle LLM-specific errors with appropriate status codes
        if (error instanceof LLMRateLimitError) {
            const retryAfterSec = Math.ceil((error.retryAfterMs || 60000) / 1000);
            const response = NextResponse.json(
                { 
                    error: 'LLM rate limit exceeded',
                    code: 'LLM_RATE_LIMITED',
                    retryAfter: retryAfterSec,
                },
                { status: 429 }
            );
            response.headers.set('Retry-After', String(retryAfterSec));
            return attachRequestId(response, requestId);
        }

        if (error instanceof LLMBudgetExceededError) {
            return attachRequestId(
                NextResponse.json(
                    { 
                        error: 'Daily LLM budget exceeded',
                        code: 'BUDGET_EXCEEDED',
                    },
                    { status: 402 } // Payment Required
                ),
                requestId
            );
        }

        logger.error('Error uploading receipt', {
            requestId,
            userId,
            path: request.nextUrl.pathname,
            method: request.method,
            error,
        });
        return attachRequestId(ApiErrors.internal(), requestId);
    }
}
