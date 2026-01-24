/**
 * Idempotency key management for preventing duplicate processing
 * Uses Upstash Redis when available, falls back to in-memory storage
 */

import { Redis } from '@upstash/redis';
import { isRateLimitingEnabled } from './env';

export interface IdempotencyRecord {
    key: string;
    response: unknown;
    createdAt: Date;
}

/**
 * In-memory idempotency store for development/testing
 * Note: This doesn't work across serverless instances
 */
class InMemoryIdempotencyStore {
    private records: Map<string, { response: unknown; createdAt: number }> = new Map();
    private lastPruneAt = 0;
    private readonly pruneIntervalMs = 60 * 1000; // Prune every minute

    constructor(private readonly ttlMs: number) {}

    private pruneExpired(now: number): void {
        if (now - this.lastPruneAt < this.pruneIntervalMs) {
            return;
        }

        for (const [key, record] of this.records.entries()) {
            if (now - record.createdAt > this.ttlMs) {
                this.records.delete(key);
            }
        }

        this.lastPruneAt = now;
    }

    async check(key: string): Promise<IdempotencyRecord | null> {
        const now = Date.now();
        this.pruneExpired(now);

        const record = this.records.get(key);
        if (!record) {
            return null;
        }

        // Check if expired
        if (now - record.createdAt > this.ttlMs) {
            this.records.delete(key);
            return null;
        }

        return {
            key,
            response: record.response,
            createdAt: new Date(record.createdAt),
        };
    }

    async store(key: string, response: unknown): Promise<void> {
        this.records.set(key, {
            response,
            createdAt: Date.now(),
        });
    }
}

/**
 * Redis-backed idempotency store for production
 */
class RedisIdempotencyStore {
    private redis: Redis;
    private readonly prefix = 'taxhelper:idempotency:';

    constructor(private readonly ttlSeconds: number) {
        this.redis = new Redis({
            url: process.env.UPSTASH_REDIS_REST_URL!,
            token: process.env.UPSTASH_REDIS_REST_TOKEN!,
        });
    }

    async check(key: string): Promise<IdempotencyRecord | null> {
        const data = await this.redis.get<{ response: unknown; createdAt: number }>(
            this.prefix + key
        );

        if (!data) {
            return null;
        }

        return {
            key,
            response: data.response,
            createdAt: new Date(data.createdAt),
        };
    }

    async store(key: string, response: unknown): Promise<void> {
        await this.redis.set(
            this.prefix + key,
            { response, createdAt: Date.now() },
            { ex: this.ttlSeconds }
        );
    }
}

export class IdempotencyService {
    private readonly ttlMs: number;
    private readonly ttlSeconds: number;
    private _store: InMemoryIdempotencyStore | RedisIdempotencyStore | null = null;

    constructor(ttlMs: number = 24 * 60 * 60 * 1000) { // Default 24 hours
        this.ttlMs = ttlMs;
        this.ttlSeconds = Math.ceil(ttlMs / 1000);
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
     * @param key The idempotency key to check
     * @returns The stored record if found and not expired, null otherwise
     */
    async check(key: string): Promise<IdempotencyRecord | null> {
        if (!key) {
            return null;
        }
        return this.getStore().check(key);
    }

    /**
     * Store a response for an idempotency key
     * @param key The idempotency key
     * @param response The response to store
     */
    async store(key: string, response: unknown): Promise<void> {
        if (!key) {
            return;
        }
        return this.getStore().store(key, response);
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
