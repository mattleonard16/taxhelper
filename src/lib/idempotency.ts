/**
 * Idempotency key management for preventing duplicate processing
 * Uses Upstash Redis when available, falls back to in-memory storage
 *
 * SECURITY: Keys are scoped by userId to prevent cross-user cache leaks
 */

import { Redis } from '@upstash/redis';
import { isRateLimitingEnabled } from './env';

export interface IdempotencyRecord {
    key: string;
    userId: string;
    response: unknown;
    createdAt: Date;
}

/**
 * In-memory idempotency store for development/testing
 * Note: This doesn't work across serverless instances
 */
class InMemoryIdempotencyStore {
    private records: Map<string, { response: unknown; createdAt: number }> = new Map();
    private locks: Map<string, number> = new Map(); // key -> expiration timestamp
    private lastPruneAt = 0;
    private readonly pruneIntervalMs = 60 * 1000; // Prune every minute
    private readonly prefix = 'taxhelper:idempotency:';
    private readonly lockPrefix = 'taxhelper:idempotency:lock:';

    constructor(private readonly ttlMs: number) {}

    private buildKey(userId: string, key: string): string {
        return `${this.prefix}${userId}:${key}`;
    }

    private buildLockKey(userId: string, key: string): string {
        return `${this.lockPrefix}${userId}:${key}`;
    }

    private pruneExpired(now: number): void {
        if (now - this.lastPruneAt < this.pruneIntervalMs) {
            return;
        }

        for (const [key, record] of this.records.entries()) {
            if (now - record.createdAt > this.ttlMs) {
                this.records.delete(key);
            }
        }

        // Prune expired locks
        for (const [key, expiration] of this.locks.entries()) {
            if (now > expiration) {
                this.locks.delete(key);
            }
        }

        this.lastPruneAt = now;
    }

    async check(userId: string, key: string): Promise<IdempotencyRecord | null> {
        const now = Date.now();
        this.pruneExpired(now);

        const fullKey = this.buildKey(userId, key);
        const record = this.records.get(fullKey);
        if (!record) {
            return null;
        }

        // Check if expired
        if (now - record.createdAt > this.ttlMs) {
            this.records.delete(fullKey);
            return null;
        }

        return {
            key,
            userId,
            response: record.response,
            createdAt: new Date(record.createdAt),
        };
    }

    async store(userId: string, key: string, response: unknown): Promise<void> {
        const fullKey = this.buildKey(userId, key);
        this.records.set(fullKey, {
            response,
            createdAt: Date.now(),
        });
    }

    async acquireLock(userId: string, key: string, ttlSeconds: number): Promise<boolean> {
        const now = Date.now();
        this.pruneExpired(now);

        const lockKey = this.buildLockKey(userId, key);
        const existingExpiration = this.locks.get(lockKey);

        // If lock exists and hasn't expired, fail to acquire
        if (existingExpiration && now < existingExpiration) {
            return false;
        }

        // Acquire the lock
        this.locks.set(lockKey, now + ttlSeconds * 1000);
        return true;
    }

    async releaseLock(userId: string, key: string): Promise<void> {
        const lockKey = this.buildLockKey(userId, key);
        this.locks.delete(lockKey);
    }
}

/**
 * Redis-backed idempotency store for production
 */
class RedisIdempotencyStore {
    private redis: Redis;
    private readonly prefix = 'taxhelper:idempotency:';
    private readonly lockPrefix = 'taxhelper:idempotency:lock:';

    constructor(private readonly ttlSeconds: number) {
        this.redis = new Redis({
            url: process.env.UPSTASH_REDIS_REST_URL!,
            token: process.env.UPSTASH_REDIS_REST_TOKEN!,
        });
    }

    private buildKey(userId: string, key: string): string {
        return `${this.prefix}${userId}:${key}`;
    }

    private buildLockKey(userId: string, key: string): string {
        return `${this.lockPrefix}${userId}:${key}`;
    }

    async check(userId: string, key: string): Promise<IdempotencyRecord | null> {
        const fullKey = this.buildKey(userId, key);
        const data = await this.redis.get<{ response: unknown; createdAt: number }>(fullKey);

        if (!data) {
            return null;
        }

        return {
            key,
            userId,
            response: data.response,
            createdAt: new Date(data.createdAt),
        };
    }

    async store(userId: string, key: string, response: unknown): Promise<void> {
        const fullKey = this.buildKey(userId, key);
        await this.redis.set(
            fullKey,
            { response, createdAt: Date.now() },
            { ex: this.ttlSeconds }
        );
    }

    async acquireLock(userId: string, key: string, ttlSeconds: number): Promise<boolean> {
        const lockKey = this.buildLockKey(userId, key);
        // Use SET NX (set if not exists) with expiration for atomic lock acquisition
        const result = await this.redis.set(lockKey, Date.now(), { nx: true, ex: ttlSeconds });
        return result === 'OK';
    }

    async releaseLock(userId: string, key: string): Promise<void> {
        const lockKey = this.buildLockKey(userId, key);
        await this.redis.del(lockKey);
    }
}

export class IdempotencyService {
    private readonly ttlMs: number;
    private readonly ttlSeconds: number;
    private readonly lockTtlSeconds: number;
    private _store: InMemoryIdempotencyStore | RedisIdempotencyStore | null = null;

    constructor(ttlMs: number = 24 * 60 * 60 * 1000, lockTtlSeconds: number = 30) { // Default 24 hours, 30 second lock
        this.ttlMs = ttlMs;
        this.ttlSeconds = Math.ceil(ttlMs / 1000);
        this.lockTtlSeconds = lockTtlSeconds;
    }

    private getStore(): InMemoryIdempotencyStore | RedisIdempotencyStore {
        if (!this._store) {
            if (isRateLimitingEnabled()) {
                this._store = new RedisIdempotencyStore(this.ttlSeconds);
            } else {
                this._store = new InMemoryIdempotencyStore(this.ttlMs);
            }
        }
        return this._store;
    }

    /**
     * Check if an idempotency key exists and return the stored response
     * Keys are scoped by userId to prevent cross-user cache access
     * @param userId The user ID to scope the key
     * @param key The idempotency key to check
     * @returns The stored record if found and not expired, null otherwise
     */
    async check(userId: string, key: string): Promise<IdempotencyRecord | null> {
        if (!userId || !key) {
            return null;
        }
        return this.getStore().check(userId, key);
    }

    /**
     * Store a response for an idempotency key
     * Keys are scoped by userId to prevent cross-user cache access
     * @param userId The user ID to scope the key
     * @param key The idempotency key
     * @param response The response to store
     */
    async store(userId: string, key: string, response: unknown): Promise<void> {
        if (!userId || !key) {
            return;
        }
        return this.getStore().store(userId, key, response);
    }

    /**
     * Acquire a lock to prevent duplicate in-flight processing
     * @param userId The user ID to scope the lock
     * @param key The idempotency key
     * @param ttlSeconds Optional TTL override for the lock (defaults to constructor value)
     * @returns true if lock was acquired, false if already locked
     */
    async acquireLock(userId: string, key: string, ttlSeconds?: number): Promise<boolean> {
        if (!userId || !key) {
            return false;
        }
        return this.getStore().acquireLock(userId, key, ttlSeconds ?? this.lockTtlSeconds);
    }

    /**
     * Release a previously acquired lock
     * @param userId The user ID to scope the lock
     * @param key The idempotency key
     */
    async releaseLock(userId: string, key: string): Promise<void> {
        if (!userId || !key) {
            return;
        }
        return this.getStore().releaseLock(userId, key);
    }
}

// Singleton instance for the upload endpoint
let uploadIdempotencyService: IdempotencyService | null = null;

export function getUploadIdempotencyService(): IdempotencyService {
    if (!uploadIdempotencyService) {
        uploadIdempotencyService = new IdempotencyService();
    }
    return uploadIdempotencyService;
}
