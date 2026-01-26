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
    const testUserId = 'user-123';

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
        service = new IdempotencyService(60 * 1000, 5); // 1 minute TTL, 5 second lock TTL for tests
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('check', () => {
        it('should return null for non-existent key', async () => {
            const result = await service.check(testUserId, 'non-existent-key');
            expect(result).toBeNull();
        });

        it('should return null for empty key', async () => {
            const result = await service.check(testUserId, '');
            expect(result).toBeNull();
        });

        it('should return null for empty userId', async () => {
            const result = await service.check('', 'test-key');
            expect(result).toBeNull();
        });

        it('should return stored record for existing key', async () => {
            const testResponse = { success: true, data: 'test' };
            await service.store(testUserId, 'test-key', testResponse);

            const result = await service.check(testUserId, 'test-key');

            expect(result).not.toBeNull();
            expect(result?.key).toBe('test-key');
            expect(result?.userId).toBe(testUserId);
            expect(result?.response).toEqual(testResponse);
            expect(result?.createdAt).toBeInstanceOf(Date);
        });

        it('should return null for expired key', async () => {
            const testResponse = { success: true };
            await service.store(testUserId, 'expiring-key', testResponse);

            // Advance time past TTL
            vi.advanceTimersByTime(61 * 1000);

            const result = await service.check(testUserId, 'expiring-key');
            expect(result).toBeNull();
        });

        it('should return record for non-expired key', async () => {
            const testResponse = { success: true };
            await service.store(testUserId, 'valid-key', testResponse);

            // Advance time but not past TTL
            vi.advanceTimersByTime(30 * 1000);

            const result = await service.check(testUserId, 'valid-key');
            expect(result).not.toBeNull();
            expect(result?.response).toEqual(testResponse);
        });

        it('should not return records from different users (cross-user isolation)', async () => {
            const testResponse = { secret: 'user-a-data' };
            await service.store('user-a', 'shared-key', testResponse);

            // User B should not be able to access User A's cached response
            const result = await service.check('user-b', 'shared-key');
            expect(result).toBeNull();
        });
    });

    describe('store', () => {
        it('should store response with key scoped to user', async () => {
            const testResponse = { data: 'test-data' };
            await service.store(testUserId, 'store-test', testResponse);

            const result = await service.check(testUserId, 'store-test');
            expect(result?.response).toEqual(testResponse);
        });

        it('should not store with empty key', async () => {
            await service.store(testUserId, '', { data: 'should-not-store' });

            // Empty key returns null regardless
            const result = await service.check(testUserId, '');
            expect(result).toBeNull();
        });

        it('should not store with empty userId', async () => {
            await service.store('', 'test-key', { data: 'should-not-store' });

            // Empty userId returns null regardless
            const result = await service.check('', 'test-key');
            expect(result).toBeNull();
        });

        it('should overwrite existing key', async () => {
            await service.store(testUserId, 'overwrite-test', { version: 1 });
            await service.store(testUserId, 'overwrite-test', { version: 2 });

            const result = await service.check(testUserId, 'overwrite-test');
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

            await service.store(testUserId, 'complex-key', complexResponse);

            const result = await service.check(testUserId, 'complex-key');
            expect(result?.response).toEqual(complexResponse);
        });

        it('should allow same key for different users', async () => {
            await service.store('user-a', 'same-key', { user: 'a' });
            await service.store('user-b', 'same-key', { user: 'b' });

            const resultA = await service.check('user-a', 'same-key');
            const resultB = await service.check('user-b', 'same-key');

            expect(resultA?.response).toEqual({ user: 'a' });
            expect(resultB?.response).toEqual({ user: 'b' });
        });
    });

    describe('acquireLock', () => {
        it('should acquire lock successfully when not locked', async () => {
            const acquired = await service.acquireLock(testUserId, 'lock-key');
            expect(acquired).toBe(true);
        });

        it('should fail to acquire lock when already locked', async () => {
            await service.acquireLock(testUserId, 'lock-key');
            const secondAttempt = await service.acquireLock(testUserId, 'lock-key');
            expect(secondAttempt).toBe(false);
        });

        it('should not acquire lock with empty userId', async () => {
            const acquired = await service.acquireLock('', 'lock-key');
            expect(acquired).toBe(false);
        });

        it('should not acquire lock with empty key', async () => {
            const acquired = await service.acquireLock(testUserId, '');
            expect(acquired).toBe(false);
        });

        it('should allow lock acquisition after lock expires', async () => {
            await service.acquireLock(testUserId, 'expiring-lock');

            // Advance time past lock TTL (5 seconds for test)
            vi.advanceTimersByTime(6 * 1000);

            const acquired = await service.acquireLock(testUserId, 'expiring-lock');
            expect(acquired).toBe(true);
        });

        it('should scope locks by userId (cross-user isolation)', async () => {
            // User A acquires lock
            const userALock = await service.acquireLock('user-a', 'shared-lock-key');
            expect(userALock).toBe(true);

            // User B should be able to acquire lock on same key (different user scope)
            const userBLock = await service.acquireLock('user-b', 'shared-lock-key');
            expect(userBLock).toBe(true);
        });

        it('should use custom TTL when provided', async () => {
            await service.acquireLock(testUserId, 'custom-ttl-lock', 2);

            // After 2 seconds, lock should be released
            vi.advanceTimersByTime(3 * 1000);

            const acquired = await service.acquireLock(testUserId, 'custom-ttl-lock');
            expect(acquired).toBe(true);
        });
    });

    describe('releaseLock', () => {
        it('should release an acquired lock', async () => {
            await service.acquireLock(testUserId, 'release-test');
            await service.releaseLock(testUserId, 'release-test');

            const acquired = await service.acquireLock(testUserId, 'release-test');
            expect(acquired).toBe(true);
        });

        it('should not throw when releasing non-existent lock', async () => {
            await expect(service.releaseLock(testUserId, 'non-existent')).resolves.not.toThrow();
        });

        it('should not release lock with empty userId', async () => {
            await service.acquireLock(testUserId, 'lock-key');
            await service.releaseLock('', 'lock-key');

            // Lock should still be held
            const acquired = await service.acquireLock(testUserId, 'lock-key');
            expect(acquired).toBe(false);
        });

        it('should not release lock with empty key', async () => {
            await service.acquireLock(testUserId, 'lock-key');
            await service.releaseLock(testUserId, '');

            // Lock should still be held
            const acquired = await service.acquireLock(testUserId, 'lock-key');
            expect(acquired).toBe(false);
        });
    });

    describe('TTL behavior', () => {
        it('should use default 24-hour TTL when not specified', async () => {
            const defaultService = new IdempotencyService();
            await defaultService.store(testUserId, 'long-lived-key', { data: 'test' });

            // Advance 23 hours - should still exist
            vi.advanceTimersByTime(23 * 60 * 60 * 1000);
            let result = await defaultService.check(testUserId, 'long-lived-key');
            expect(result).not.toBeNull();

            // Advance past 24 hours - should be expired
            vi.advanceTimersByTime(2 * 60 * 60 * 1000);
            result = await defaultService.check(testUserId, 'long-lived-key');
            expect(result).toBeNull();
        });

        it('should prune expired entries periodically', async () => {
            // Store multiple keys
            await service.store(testUserId, 'key-1', { id: 1 });
            await service.store(testUserId, 'key-2', { id: 2 });
            await service.store(testUserId, 'key-3', { id: 3 });

            // Advance time past TTL
            vi.advanceTimersByTime(61 * 1000);

            // Trigger pruning by calling check (pruning happens on check)
            await service.check(testUserId, 'trigger-prune');

            // All previous keys should be expired/pruned
            expect(await service.check(testUserId, 'key-1')).toBeNull();
            expect(await service.check(testUserId, 'key-2')).toBeNull();
            expect(await service.check(testUserId, 'key-3')).toBeNull();
        });
    });

    describe('cross-user security', () => {
        it('should prevent User B from accessing User A cached response by guessing key', async () => {
            // User A makes a request with a predictable idempotency key
            const userAResponse = {
                success: true,
                data: { receiptId: 'sensitive-receipt-123', amount: 999.99 },
            };
            await service.store('user-a', 'receipt-upload-2024-01-15', userAResponse);

            // User B tries to use the same key
            const userBResult = await service.check('user-b', 'receipt-upload-2024-01-15');

            // User B should NOT get User A's data
            expect(userBResult).toBeNull();
        });

        it('should prevent cross-user lock interference', async () => {
            // User A acquires a lock
            await service.acquireLock('user-a', 'upload-lock');

            // User B should still be able to process (their own scoped lock)
            const userBLock = await service.acquireLock('user-b', 'upload-lock');
            expect(userBLock).toBe(true);
        });
    });
});
