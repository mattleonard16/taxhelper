import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getInsightCacheTtlMs, getInsightCacheTtlSeconds, isInsightRunFresh } from '../cache-policy';

const MS_PER_SECOND = 1000;

describe('cache-policy', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('getInsightCacheTtlMs', () => {
    it('uses production default (6 hours) when NODE_ENV is production', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.INSIGHT_CACHE_TTL_SECONDS;

      expect(getInsightCacheTtlMs()).toBe(21600 * MS_PER_SECOND); // 6 hours
    });

    it('uses development default (1 hour) when NODE_ENV is development', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      delete process.env.INSIGHT_CACHE_TTL_SECONDS;

      expect(getInsightCacheTtlMs()).toBe(3600 * MS_PER_SECOND); // 1 hour
    });

    it('uses test default (60 seconds) when NODE_ENV is test', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
      delete process.env.INSIGHT_CACHE_TTL_SECONDS;

      expect(getInsightCacheTtlMs()).toBe(60 * MS_PER_SECOND); // 1 minute
    });

    it('falls back to development default when NODE_ENV is undefined', () => {
      delete process.env.NODE_ENV;
      delete process.env.INSIGHT_CACHE_TTL_SECONDS;

      expect(getInsightCacheTtlMs()).toBe(3600 * MS_PER_SECOND); // 1 hour
    });

    it('uses env override when INSIGHT_CACHE_TTL_SECONDS is set', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.INSIGHT_CACHE_TTL_SECONDS = '7200';

      expect(getInsightCacheTtlMs()).toBe(7200 * MS_PER_SECOND); // 2 hours
    });

    it('ignores invalid INSIGHT_CACHE_TTL_SECONDS and uses default', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      process.env.INSIGHT_CACHE_TTL_SECONDS = 'invalid';

      expect(getInsightCacheTtlMs()).toBe(3600 * MS_PER_SECOND); // 1 hour
    });

    it('ignores zero INSIGHT_CACHE_TTL_SECONDS and uses default', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      process.env.INSIGHT_CACHE_TTL_SECONDS = '0';

      expect(getInsightCacheTtlMs()).toBe(3600 * MS_PER_SECOND);
    });

    it('ignores negative INSIGHT_CACHE_TTL_SECONDS and uses default', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      process.env.INSIGHT_CACHE_TTL_SECONDS = '-100';

      expect(getInsightCacheTtlMs()).toBe(3600 * MS_PER_SECOND);
    });
  });

  describe('getInsightCacheTtlSeconds', () => {
    it('returns TTL in seconds for production', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.INSIGHT_CACHE_TTL_SECONDS;

      expect(getInsightCacheTtlSeconds()).toBe(21600); // 6 hours
    });

    it('returns custom TTL in seconds when override is set', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.INSIGHT_CACHE_TTL_SECONDS = '43200';

      expect(getInsightCacheTtlSeconds()).toBe(43200); // 12 hours
    });
  });

  describe('isInsightRunFresh', () => {
    it('returns true when insight is within TTL', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      delete process.env.INSIGHT_CACHE_TTL_SECONDS;

      const now = new Date();
      const generatedAt = new Date(now.getTime() - 30 * 60 * 1000); // 30 minutes ago

      expect(isInsightRunFresh(generatedAt, now)).toBe(true);
    });

    it('returns false when insight is older than TTL', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      delete process.env.INSIGHT_CACHE_TTL_SECONDS;

      const now = new Date();
      const generatedAt = new Date(now.getTime() - 2 * 60 * 60 * 1000); // 2 hours ago

      expect(isInsightRunFresh(generatedAt, now)).toBe(false);
    });

    it('uses custom TTL from environment variable', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.INSIGHT_CACHE_TTL_SECONDS = '120'; // 2 minutes

      const now = new Date();
      const generatedAt = new Date(now.getTime() - 60 * 1000); // 1 minute ago

      expect(isInsightRunFresh(generatedAt, now)).toBe(true);

      const oldGeneratedAt = new Date(now.getTime() - 3 * 60 * 1000); // 3 minutes ago
      expect(isInsightRunFresh(oldGeneratedAt, now)).toBe(false);
    });
  });
});
