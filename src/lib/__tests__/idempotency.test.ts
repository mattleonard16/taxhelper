/**
 * Tests for Idempotency Service
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { IdempotencyService } from '../idempotency';

// Mock Redis - we only test in-memory mode
vi.mock('@upstash/redis', () => ({
    Redis: vi.fn(),
}));

vi.mock('../env', () => ({
    isRateLimitingEnabled: vi.fn().mockReturnValue(false),
}));

describe('IdempotencyService', () => {
    let service: IdempotencyService;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
        service = new IdempotencyService(60 * 1000); // 1 minute TTL for tests
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('check', () => {
        it('should return null for non-existent key', async () => {
            const result = await service.check('non-existent-key');
            expect(result).toBeNull();
        });

        it('should return null for empty key', async () => {
            const result = await service.check('');
            expect(result).toBeNull();
        });

        it('should return stored record for existing key', async () => {
            const testResponse = { success: true, data: 'test' };
            await service.store('test-key', testResponse);

            const result = await service.check('test-key');

            expect(result).not.toBeNull();
            expect(result?.key).toBe('test-key');
            expect(result?.response).toEqual(testResponse);
            expect(result?.createdAt).toBeInstanceOf(Date);
        });

        it('should return null for expired key', async () => {
            const testResponse = { success: true };
            await service.store('expiring-key', testResponse);

            // Advance time past TTL
            vi.advanceTimersByTime(61 * 1000);

            const result = await service.check('expiring-key');
            expect(result).toBeNull();
        });

        it('should return record for non-expired key', async () => {
            const testResponse = { success: true };
            await service.store('valid-key', testResponse);

            // Advance time but not past TTL
            vi.advanceTimersByTime(30 * 1000);

            const result = await service.check('valid-key');
            expect(result).not.toBeNull();
            expect(result?.response).toEqual(testResponse);
        });
    });

    describe('store', () => {
        it('should store response with key', async () => {
            const testResponse = { data: 'test-data' };
            await service.store('store-test', testResponse);

            const result = await service.check('store-test');
            expect(result?.response).toEqual(testResponse);
        });

        it('should not store with empty key', async () => {
            await service.store('', { data: 'should-not-store' });

            // Empty key returns null regardless
            const result = await service.check('');
            expect(result).toBeNull();
        });

        it('should overwrite existing key', async () => {
            await service.store('overwrite-test', { version: 1 });
            await service.store('overwrite-test', { version: 2 });

            const result = await service.check('overwrite-test');
            expect(result?.response).toEqual({ version: 2 });
        });

        it('should store complex response objects', async () => {
            const complexResponse = {
                success: true,
                async: false,
                data: {
                    filename: 'test.jpg',
                    storagePath: 'receipts/user-1/OTHER/test.jpg',
                    items: [{ name: 'item1', price: 10.99 }],
                    nested: { deeply: { value: true } },
                },
            };

            await service.store('complex-key', complexResponse);

            const result = await service.check('complex-key');
            expect(result?.response).toEqual(complexResponse);
        });
    });

    describe('TTL behavior', () => {
        it('should use default 24-hour TTL when not specified', async () => {
            const defaultService = new IdempotencyService();
            await defaultService.store('long-lived-key', { data: 'test' });

            // Advance 23 hours - should still exist
            vi.advanceTimersByTime(23 * 60 * 60 * 1000);
            let result = await defaultService.check('long-lived-key');
            expect(result).not.toBeNull();

            // Advance past 24 hours - should be expired
            vi.advanceTimersByTime(2 * 60 * 60 * 1000);
            result = await defaultService.check('long-lived-key');
            expect(result).toBeNull();
        });

        it('should prune expired entries periodically', async () => {
            // Store multiple keys
            await service.store('key-1', { id: 1 });
            await service.store('key-2', { id: 2 });
            await service.store('key-3', { id: 3 });

            // Advance time past TTL
            vi.advanceTimersByTime(61 * 1000);

            // Trigger pruning by calling check (pruning happens on check)
            await service.check('trigger-prune');

            // All previous keys should be expired/pruned
            expect(await service.check('key-1')).toBeNull();
            expect(await service.check('key-2')).toBeNull();
            expect(await service.check('key-3')).toBeNull();
        });
    });
});
