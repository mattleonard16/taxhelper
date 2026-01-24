/**
 * Circuit Breaker for LLM Provider Failures
 *
 * Implements the circuit breaker pattern to handle LLM provider failures gracefully.
 * Prevents cascading failures by failing fast when a provider is unavailable.
 *
 * States:
 * - CLOSED: Normal operation, requests go through
 * - OPEN: Circuit tripped, fail fast without calling provider
 * - HALF_OPEN: Testing if provider recovered
 *
 * Serverless Note: Circuit state is stored in-memory and won't persist across
 * cold starts or different serverless instances. Each instance maintains its
 * own circuit state, which provides per-instance protection but not global
 * coordination. For production deployments requiring distributed circuit
 * breaking, consider implementing Redis-backed state storage.
 */

import { logger } from '@/lib/logger';
import { LLMError } from './errors';

export enum CircuitState {
    CLOSED = 'CLOSED',
    OPEN = 'OPEN',
    HALF_OPEN = 'HALF_OPEN',
}

export class CircuitBreakerOpenError extends LLMError {
    constructor(
        public readonly provider: string,
        public readonly openedAt: number,
        public readonly retryAfterMs: number
    ) {
        super(
            `Circuit breaker is open for provider ${provider}. Retry after ${retryAfterMs}ms.`,
            'CIRCUIT_BREAKER_OPEN',
            false
        );
        this.name = 'CircuitBreakerOpenError';
    }
}

export interface CircuitBreakerConfig {
    /** Number of failures required to open the circuit */
    failureThreshold: number;
    /** Time window in ms to count failures */
    failureWindow: number;
    /** How long to keep circuit open before trying half-open */
    openDuration: number;
    /** Optional provider name for logging */
    provider: string;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
    failureThreshold: 5,
    failureWindow: 60000, // 1 minute
    openDuration: 30000, // 30 seconds
    provider: 'default',
};

export class CircuitBreaker {
    private state: CircuitState = CircuitState.CLOSED;
    private failures: number[] = []; // failure timestamps
    private lastFailure: number = 0;
    private openedAt: number = 0;
    private readonly config: CircuitBreakerConfig;

    constructor(config: Partial<CircuitBreakerConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Execute a function with circuit breaker protection
     */
    async execute<T>(fn: () => Promise<T>): Promise<T> {
        this.updateState();

        if (this.state === CircuitState.OPEN) {
            const retryAfterMs = this.getRetryAfterMs();
            logger.warn('Circuit breaker is open, failing fast', {
                provider: this.config.provider,
                state: this.state,
                openedAt: this.openedAt,
                retryAfterMs,
            });
            throw new CircuitBreakerOpenError(
                this.config.provider,
                this.openedAt,
                retryAfterMs
            );
        }

        const wasHalfOpen = this.state === CircuitState.HALF_OPEN;

        try {
            const result = await fn();
            this.recordSuccess();
            return result;
        } catch (error) {
            this.recordFailure();

            // If we were in HALF_OPEN and failed, go back to OPEN immediately
            if (wasHalfOpen) {
                this.tripCircuit();
                logger.warn('Half-open test failed, circuit re-opened', {
                    provider: this.config.provider,
                    error: error instanceof Error ? error.message : String(error),
                });
            }

            throw error;
        }
    }

    /**
     * Get the current circuit state
     */
    getState(): CircuitState {
        this.updateState();
        return this.state;
    }

    /**
     * Get circuit breaker statistics
     */
    getStats(): {
        state: CircuitState;
        recentFailures: number;
        openedAt: number | null;
        retryAfterMs: number | null;
    } {
        this.updateState();
        const recentFailures = this.getRecentFailures().length;

        return {
            state: this.state,
            recentFailures,
            openedAt: this.state === CircuitState.OPEN ? this.openedAt : null,
            retryAfterMs:
                this.state === CircuitState.OPEN ? this.getRetryAfterMs() : null,
        };
    }

    /**
     * Manually reset the circuit breaker to closed state
     */
    reset(): void {
        this.state = CircuitState.CLOSED;
        this.failures = [];
        this.lastFailure = 0;
        this.openedAt = 0;
        logger.info('Circuit breaker manually reset', {
            provider: this.config.provider,
        });
    }

    /**
     * Update the state based on timing
     */
    private updateState(): void {
        if (this.state === CircuitState.OPEN) {
            const elapsed = Date.now() - this.openedAt;
            if (elapsed >= this.config.openDuration) {
                this.state = CircuitState.HALF_OPEN;
                logger.info('Circuit breaker transitioned to half-open', {
                    provider: this.config.provider,
                    elapsedMs: elapsed,
                });
            }
        }
    }

    /**
     * Record a successful call
     */
    private recordSuccess(): void {
        if (this.state === CircuitState.HALF_OPEN) {
            // Successful test in half-open state, close the circuit
            this.state = CircuitState.CLOSED;
            this.failures = [];
            this.openedAt = 0;
            logger.info('Circuit breaker closed after successful test', {
                provider: this.config.provider,
            });
        }
    }

    /**
     * Record a failed call
     */
    private recordFailure(): void {
        const now = Date.now();
        this.failures.push(now);
        this.lastFailure = now;

        // Clean up old failures outside the window
        this.failures = this.getRecentFailures();

        // Check if we should trip the circuit
        if (
            this.state === CircuitState.CLOSED &&
            this.failures.length >= this.config.failureThreshold
        ) {
            this.tripCircuit();
        }
    }

    /**
     * Trip the circuit to OPEN state
     */
    private tripCircuit(): void {
        this.state = CircuitState.OPEN;
        this.openedAt = Date.now();
        logger.warn('Circuit breaker tripped to open', {
            provider: this.config.provider,
            failureCount: this.failures.length,
            threshold: this.config.failureThreshold,
            openDurationMs: this.config.openDuration,
        });
    }

    /**
     * Get failures within the configured window
     */
    private getRecentFailures(): number[] {
        const cutoff = Date.now() - this.config.failureWindow;
        return this.failures.filter((ts) => ts > cutoff);
    }

    /**
     * Get time remaining before retry is allowed
     */
    private getRetryAfterMs(): number {
        if (this.state !== CircuitState.OPEN) {
            return 0;
        }
        const elapsed = Date.now() - this.openedAt;
        return Math.max(0, this.config.openDuration - elapsed);
    }
}

// Provider-specific circuit breakers
// Note: This is module-level state that won't persist across serverless cold starts
// or different instances. In a serverless environment, each instance maintains its own
// circuit state. For distributed circuit breaking, consider using Redis-backed state.
const circuitBreakers = new Map<string, CircuitBreaker>();

/**
 * Get or create a circuit breaker for a specific provider
 */
export function getCircuitBreaker(
    provider: string,
    config?: Partial<CircuitBreakerConfig>
): CircuitBreaker {
    let breaker = circuitBreakers.get(provider);
    if (!breaker) {
        breaker = new CircuitBreaker({ ...config, provider });
        circuitBreakers.set(provider, breaker);
    }
    return breaker;
}

/**
 * Execute a function with circuit breaker protection for a provider
 */
export async function withCircuitBreaker<T>(
    provider: string,
    fn: () => Promise<T>,
    config?: Partial<CircuitBreakerConfig>
): Promise<T> {
    const breaker = getCircuitBreaker(provider, config);
    return breaker.execute(fn);
}

/**
 * Reset all circuit breakers (useful for testing)
 */
export function resetAllCircuitBreakers(): void {
    circuitBreakers.forEach((breaker) => breaker.reset());
    circuitBreakers.clear();
}

/**
 * Get statistics for all circuit breakers
 */
export function getAllCircuitBreakerStats(): Record<
    string,
    ReturnType<CircuitBreaker['getStats']>
> {
    const stats: Record<string, ReturnType<CircuitBreaker['getStats']>> = {};
    circuitBreakers.forEach((breaker, provider) => {
        stats[provider] = breaker.getStats();
    });
    return stats;
}
