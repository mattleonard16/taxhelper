const MS_PER_SECOND = 1000;

/**
 * Default TTL values in seconds based on environment
 * - Production: 6 hours (21600 seconds) - balances freshness with performance
 * - Development: 1 hour (3600 seconds) - allows testing cache behavior
 * - Test: 1 minute (60 seconds) - minimal TTL for fast test cycles
 */
const DEFAULT_TTL_SECONDS = {
  production: 21600,   // 6 hours
  development: 3600,   // 1 hour
  test: 60,            // 1 minute
} as const;

const getDefaultTtlSeconds = (): number => {
  const env = process.env.NODE_ENV || "development";
  if (env === "production") return DEFAULT_TTL_SECONDS.production;
  if (env === "test") return DEFAULT_TTL_SECONDS.test;
  return DEFAULT_TTL_SECONDS.development;
};

const parseTtlSeconds = (raw: string | undefined): number | null => {
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
};

/**
 * Get the insight cache TTL in milliseconds.
 * Can be overridden via INSIGHT_CACHE_TTL_SECONDS environment variable.
 */
export const getInsightCacheTtlMs = (): number => {
  const ttlSeconds =
    parseTtlSeconds(process.env.INSIGHT_CACHE_TTL_SECONDS) ?? getDefaultTtlSeconds();
  return ttlSeconds * MS_PER_SECOND;
};

/**
 * Get the insight cache TTL in seconds.
 * Useful for cache headers and debugging.
 */
export const getInsightCacheTtlSeconds = (): number => {
  return parseTtlSeconds(process.env.INSIGHT_CACHE_TTL_SECONDS) ?? getDefaultTtlSeconds();
};

export const isInsightRunFresh = (generatedAt: Date, now = new Date()) => {
  return now.getTime() - generatedAt.getTime() < getInsightCacheTtlMs();
};
