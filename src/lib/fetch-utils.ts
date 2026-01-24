/**
 * Fetch utilities with timeout and abort support for preventing "Failed to fetch" errors
 * during navigation and component unmount.
 */

export interface FetchWithTimeoutOptions extends Omit<RequestInit, 'signal'> {
  timeoutMs?: number;
  signal?: AbortSignal;
}

/**
 * Default timeout for fetch requests (30 seconds)
 */
export const DEFAULT_FETCH_TIMEOUT_MS = 30_000;

/**
 * Fetch wrapper that adds timeout support and proper AbortController handling.
 * Combines external abort signal with internal timeout signal.
 *
 * @param url - The URL to fetch
 * @param options - Fetch options with optional timeoutMs
 * @returns Promise that resolves with the Response or rejects on timeout/abort
 */
export async function fetchWithTimeout(
  url: string,
  options: FetchWithTimeoutOptions = {}
): Promise<Response> {
  const { timeoutMs = DEFAULT_FETCH_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // If an external signal is provided, listen for its abort event
  const handleExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', handleExternalAbort);
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    });
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      // Check if it was a timeout or external abort
      if (externalSignal?.aborted) {
        throw new DOMException('Request aborted', 'AbortError');
      }
      throw new DOMException(`Request timeout after ${timeoutMs}ms`, 'TimeoutError');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', handleExternalAbort);
    }
  }
}

/**
 * Creates an AbortController that automatically aborts after the specified timeout.
 * Useful for wrapping multiple fetch calls with a shared timeout.
 *
 * @param timeoutMs - Timeout in milliseconds
 * @returns Object with controller and cleanup function
 */
export function createTimeoutController(timeoutMs: number = DEFAULT_FETCH_TIMEOUT_MS): {
  controller: AbortController;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  return {
    controller,
    cleanup: () => clearTimeout(timeoutId),
  };
}

/**
 * Checks if an error is an abort error (from AbortController)
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof Error &&
    (error.name === 'AbortError' || error.name === 'TimeoutError');
}
