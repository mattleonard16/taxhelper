/**
 * Tests for Circuit Breaker
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    CircuitBreaker,
    CircuitState,
    CircuitBreakerOpenError,
    getCircuitBreaker,
    withCircuitBreaker,
    resetAllCircuitBreakers,
    getAllCircuitBreakerStats,
} from '../circuit-breaker';

describe('CircuitBreaker', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        resetAllCircuitBreakers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('initial state', () => {
        it('starts in CLOSED state', () => {
            const breaker = new CircuitBreaker();
            expect(breaker.getState()).toBe(CircuitState.CLOSED);
        });

        it('has zero recent failures initially', () => {
            const breaker = new CircuitBreaker();
            const stats = breaker.getStats();
            expect(stats.recentFailures).toBe(0);
            expect(stats.openedAt).toBeNull();
            expect(stats.retryAfterMs).toBeNull();
        });
    });

    describe('CLOSED state', () => {
        it('allows requests to pass through', async () => {
            const breaker = new CircuitBreaker();
            const fn = vi.fn().mockResolvedValue('success');

            const result = await breaker.execute(fn);

            expect(result).toBe('success');
            expect(fn).toHaveBeenCalledTimes(1);
        });

        it('records failures but stays closed under threshold', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 5,
                failureWindow: 60000,
            });

            for (let i = 0; i < 4; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(breaker.execute(fn)).rejects.toThrow('fail');
            }

            expect(breaker.getState()).toBe(CircuitState.CLOSED);
            expect(breaker.getStats().recentFailures).toBe(4);
        });

        it('trips to OPEN after reaching failure threshold', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 5,
                failureWindow: 60000,
            });

            for (let i = 0; i < 5; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(breaker.execute(fn)).rejects.toThrow('fail');
            }

            expect(breaker.getState()).toBe(CircuitState.OPEN);
        });

        it('does not count failures outside the window', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 5,
                failureWindow: 60000,
            });

            // 3 failures at time 0
            for (let i = 0; i < 3; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(breaker.execute(fn)).rejects.toThrow('fail');
            }

            // Advance time past the window
            vi.advanceTimersByTime(70000);

            // 2 more failures - these should be the only ones counted
            for (let i = 0; i < 2; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(breaker.execute(fn)).rejects.toThrow('fail');
            }

            expect(breaker.getState()).toBe(CircuitState.CLOSED);
            expect(breaker.getStats().recentFailures).toBe(2);
        });
    });

    describe('OPEN state', () => {
        it('fails fast without calling the function', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 30000,
                provider: 'test-provider',
            });

            // Trip the circuit
            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');
            expect(breaker.getState()).toBe(CircuitState.OPEN);

            // Now try another call - should fail fast
            const successFn = vi.fn().mockResolvedValue('success');
            await expect(breaker.execute(successFn)).rejects.toThrow(
                CircuitBreakerOpenError
            );
            expect(successFn).not.toHaveBeenCalled();
        });

        it('throws CircuitBreakerOpenError with correct details', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 30000,
                provider: 'openai',
            });

            // Trip the circuit
            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');

            // Advance time a bit
            vi.advanceTimersByTime(5000);

            // Try another call
            const successFn = vi.fn().mockResolvedValue('success');
            try {
                await breaker.execute(successFn);
                expect.fail('Should have thrown');
            } catch (error) {
                expect(error).toBeInstanceOf(CircuitBreakerOpenError);
                const cbError = error as CircuitBreakerOpenError;
                expect(cbError.provider).toBe('openai');
                expect(cbError.retryAfterMs).toBeCloseTo(25000, -2);
            }
        });

        it('provides correct retry-after time', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 30000,
            });

            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');

            const stats = breaker.getStats();
            expect(stats.state).toBe(CircuitState.OPEN);
            expect(stats.retryAfterMs).toBe(30000);

            // Advance 10 seconds
            vi.advanceTimersByTime(10000);
            const newStats = breaker.getStats();
            expect(newStats.retryAfterMs).toBe(20000);
        });

        it('transitions to HALF_OPEN after openDuration', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 30000,
            });

            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');
            expect(breaker.getState()).toBe(CircuitState.OPEN);

            // Advance time past open duration
            vi.advanceTimersByTime(30001);

            expect(breaker.getState()).toBe(CircuitState.HALF_OPEN);
        });
    });

    describe('HALF_OPEN state', () => {
        it('allows one test request through', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 30000,
            });

            // Trip and wait for half-open
            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');
            vi.advanceTimersByTime(30001);
            expect(breaker.getState()).toBe(CircuitState.HALF_OPEN);

            // Test request should go through
            const successFn = vi.fn().mockResolvedValue('success');
            const result = await breaker.execute(successFn);

            expect(result).toBe('success');
            expect(successFn).toHaveBeenCalledTimes(1);
        });

        it('closes circuit on successful test', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 30000,
            });

            // Trip and wait for half-open
            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');
            vi.advanceTimersByTime(30001);

            // Successful test
            const successFn = vi.fn().mockResolvedValue('success');
            await breaker.execute(successFn);

            expect(breaker.getState()).toBe(CircuitState.CLOSED);
            expect(breaker.getStats().recentFailures).toBe(0);
        });

        it('re-opens circuit on failed test', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 30000,
            });

            // Trip and wait for half-open
            const failFn = vi.fn().mockRejectedValue(new Error('initial fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('initial fail');
            vi.advanceTimersByTime(30001);
            expect(breaker.getState()).toBe(CircuitState.HALF_OPEN);

            // Failed test
            const failAgainFn = vi.fn().mockRejectedValue(new Error('test fail'));
            await expect(breaker.execute(failAgainFn)).rejects.toThrow('test fail');

            expect(breaker.getState()).toBe(CircuitState.OPEN);
        });
    });

    describe('reset', () => {
        it('resets circuit to CLOSED state', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
            });

            // Trip the circuit
            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');
            expect(breaker.getState()).toBe(CircuitState.OPEN);

            // Reset
            breaker.reset();

            expect(breaker.getState()).toBe(CircuitState.CLOSED);
            expect(breaker.getStats().recentFailures).toBe(0);
        });

        it('allows requests after reset', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
            });

            // Trip the circuit
            const failFn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(failFn)).rejects.toThrow('fail');

            // Reset and try again
            breaker.reset();
            const successFn = vi.fn().mockResolvedValue('success');
            const result = await breaker.execute(successFn);

            expect(result).toBe('success');
        });
    });

    describe('custom configuration', () => {
        it('respects custom failure threshold', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 3,
            });

            for (let i = 0; i < 2; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(breaker.execute(fn)).rejects.toThrow('fail');
            }
            expect(breaker.getState()).toBe(CircuitState.CLOSED);

            const fn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(fn)).rejects.toThrow('fail');
            expect(breaker.getState()).toBe(CircuitState.OPEN);
        });

        it('respects custom failure window', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 3,
                failureWindow: 10000, // 10 seconds
            });

            // 2 failures
            for (let i = 0; i < 2; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(breaker.execute(fn)).rejects.toThrow('fail');
            }

            // Wait past the window
            vi.advanceTimersByTime(11000);

            // 2 more failures (previous ones should be expired)
            for (let i = 0; i < 2; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(breaker.execute(fn)).rejects.toThrow('fail');
            }

            expect(breaker.getState()).toBe(CircuitState.CLOSED);
        });

        it('respects custom open duration', async () => {
            const breaker = new CircuitBreaker({
                failureThreshold: 1,
                openDuration: 5000, // 5 seconds
            });

            // Trip the circuit
            const fn = vi.fn().mockRejectedValue(new Error('fail'));
            await expect(breaker.execute(fn)).rejects.toThrow('fail');

            // Advance 4 seconds - still open
            vi.advanceTimersByTime(4000);
            expect(breaker.getState()).toBe(CircuitState.OPEN);

            // Advance 2 more seconds - should be half-open
            vi.advanceTimersByTime(2000);
            expect(breaker.getState()).toBe(CircuitState.HALF_OPEN);
        });
    });
});

describe('CircuitBreakerOpenError', () => {
    it('has correct properties', () => {
        const error = new CircuitBreakerOpenError('openai', 1000000, 5000);

        expect(error.name).toBe('CircuitBreakerOpenError');
        expect(error.provider).toBe('openai');
        expect(error.openedAt).toBe(1000000);
        expect(error.retryAfterMs).toBe(5000);
        expect(error.code).toBe('CIRCUIT_BREAKER_OPEN');
        expect(error.retryable).toBe(false);
        expect(error.message).toContain('openai');
        expect(error.message).toContain('5000ms');
    });
});

describe('Provider Circuit Breakers', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        resetAllCircuitBreakers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('getCircuitBreaker', () => {
        it('returns same instance for same provider', () => {
            const breaker1 = getCircuitBreaker('openai');
            const breaker2 = getCircuitBreaker('openai');
            expect(breaker1).toBe(breaker2);
        });

        it('returns different instances for different providers', () => {
            const openai = getCircuitBreaker('openai');
            const anthropic = getCircuitBreaker('anthropic');
            expect(openai).not.toBe(anthropic);
        });

        it('applies config only on first creation', () => {
            const breaker1 = getCircuitBreaker('test', { failureThreshold: 10 });
            const breaker2 = getCircuitBreaker('test', { failureThreshold: 1 });

            // Both should use the original config
            expect(breaker1).toBe(breaker2);
        });
    });

    describe('withCircuitBreaker', () => {
        it('executes function with circuit breaker protection', async () => {
            const fn = vi.fn().mockResolvedValue('result');
            const result = await withCircuitBreaker('openai', fn);

            expect(result).toBe('result');
            expect(fn).toHaveBeenCalledTimes(1);
        });

        it('trips provider-specific breaker on failures', async () => {
            // Trip openai breaker
            for (let i = 0; i < 5; i++) {
                const fn = vi.fn().mockRejectedValue(new Error('fail'));
                await expect(withCircuitBreaker('openai', fn)).rejects.toThrow('fail');
            }

            // OpenAI should be open
            const openaiBreaker = getCircuitBreaker('openai');
            expect(openaiBreaker.getState()).toBe(CircuitState.OPEN);

            // Anthropic should still be closed
            const anthropicBreaker = getCircuitBreaker('anthropic');
            expect(anthropicBreaker.getState()).toBe(CircuitState.CLOSED);
        });
    });

    describe('resetAllCircuitBreakers', () => {
        it('resets all breakers', async () => {
            // Trip both breakers
            for (let i = 0; i < 5; i++) {
                await expect(
                    withCircuitBreaker('openai', () =>
                        Promise.reject(new Error('fail'))
                    )
                ).rejects.toThrow();
                await expect(
                    withCircuitBreaker('anthropic', () =>
                        Promise.reject(new Error('fail'))
                    )
                ).rejects.toThrow();
            }

            expect(getCircuitBreaker('openai').getState()).toBe(CircuitState.OPEN);
            expect(getCircuitBreaker('anthropic').getState()).toBe(CircuitState.OPEN);

            resetAllCircuitBreakers();

            // After reset, new breakers should be created in CLOSED state
            expect(getCircuitBreaker('openai').getState()).toBe(CircuitState.CLOSED);
            expect(getCircuitBreaker('anthropic').getState()).toBe(CircuitState.CLOSED);
        });
    });

    describe('getAllCircuitBreakerStats', () => {
        it('returns stats for all providers', async () => {
            getCircuitBreaker('openai');
            getCircuitBreaker('anthropic');

            // Trip openai
            for (let i = 0; i < 5; i++) {
                await expect(
                    withCircuitBreaker('openai', () =>
                        Promise.reject(new Error('fail'))
                    )
                ).rejects.toThrow();
            }

            const stats = getAllCircuitBreakerStats();

            expect(stats.openai.state).toBe(CircuitState.OPEN);
            expect(stats.anthropic.state).toBe(CircuitState.CLOSED);
        });

        it('returns empty object when no breakers exist', () => {
            const stats = getAllCircuitBreakerStats();
            expect(stats).toEqual({});
        });
    });
});

describe('Integration scenarios', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        resetAllCircuitBreakers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('full lifecycle: closed -> open -> half-open -> closed', async () => {
        const breaker = new CircuitBreaker({
            failureThreshold: 3,
            failureWindow: 60000,
            openDuration: 30000,
        });

        // 1. Start closed, requests succeed
        expect(breaker.getState()).toBe(CircuitState.CLOSED);
        await breaker.execute(() => Promise.resolve('ok'));
        expect(breaker.getState()).toBe(CircuitState.CLOSED);

        // 2. Experience failures, trip to open
        for (let i = 0; i < 3; i++) {
            await expect(
                breaker.execute(() => Promise.reject(new Error('fail')))
            ).rejects.toThrow('fail');
        }
        expect(breaker.getState()).toBe(CircuitState.OPEN);

        // 3. Fail fast while open
        await expect(
            breaker.execute(() => Promise.resolve('should not run'))
        ).rejects.toThrow(CircuitBreakerOpenError);

        // 4. Wait for half-open
        vi.advanceTimersByTime(30001);
        expect(breaker.getState()).toBe(CircuitState.HALF_OPEN);

        // 5. Successful test, back to closed
        await breaker.execute(() => Promise.resolve('recovery'));
        expect(breaker.getState()).toBe(CircuitState.CLOSED);

        // 6. Normal operation resumes
        const result = await breaker.execute(() => Promise.resolve('normal'));
        expect(result).toBe('normal');
    });

    it('intermittent failures do not trip circuit', async () => {
        const breaker = new CircuitBreaker({
            failureThreshold: 5,
            failureWindow: 60000,
        });

        // Mix of successes and failures
        await breaker.execute(() => Promise.resolve('ok'));
        await expect(
            breaker.execute(() => Promise.reject(new Error('fail')))
        ).rejects.toThrow();
        await breaker.execute(() => Promise.resolve('ok'));
        await expect(
            breaker.execute(() => Promise.reject(new Error('fail')))
        ).rejects.toThrow();
        await breaker.execute(() => Promise.resolve('ok'));

        // Should still be closed
        expect(breaker.getState()).toBe(CircuitState.CLOSED);
        expect(breaker.getStats().recentFailures).toBe(2);
    });

    it('burst of failures outside window do not accumulate', async () => {
        const breaker = new CircuitBreaker({
            failureThreshold: 5,
            failureWindow: 10000, // 10 seconds
        });

        // 2 failures
        await expect(
            breaker.execute(() => Promise.reject(new Error('fail')))
        ).rejects.toThrow();
        await expect(
            breaker.execute(() => Promise.reject(new Error('fail')))
        ).rejects.toThrow();

        // Wait 15 seconds
        vi.advanceTimersByTime(15000);

        // 2 more failures
        await expect(
            breaker.execute(() => Promise.reject(new Error('fail')))
        ).rejects.toThrow();
        await expect(
            breaker.execute(() => Promise.reject(new Error('fail')))
        ).rejects.toThrow();

        // Only 2 recent failures, circuit should be closed
        expect(breaker.getState()).toBe(CircuitState.CLOSED);
        expect(breaker.getStats().recentFailures).toBe(2);
    });
});
