import { lazy, type ComponentType } from 'react';

export interface LazyRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

const CHUNK_RELOAD_GUARD_KEY = 'wc_chunk_reload_ts_v131';

export function isChunkLoadErrorMessage(message: string): boolean {
  const lower = (message || '').toLowerCase();
  return (
    lower.includes('dynamically imported module') ||
    lower.includes('failed to fetch') ||
    lower.includes('loading chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('importing a module script failed') ||
    lower.includes('failed to load module script') ||
    lower.includes('text/html') ||
    lower.includes("unexpected token '<'")
  );
}

/**
 * Wraps React.lazy dynamic imports with automatic exponential-backoff retry
 * and single-shot cache-busting recovery when a deployment rotates chunk hashes.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options: LazyRetryOptions = {}
) {
  const maxRetries = options.maxRetries ?? 4;
  const baseDelayMs = options.baseDelayMs ?? 280;

  return lazy(async () => {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.removeItem(CHUNK_RELOAD_GUARD_KEY);
          } catch {
            // ignore storage restrictions
          }
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries) {
          const waitMs = baseDelayMs * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }
      }
    }

    const errMsg = lastError instanceof Error ? lastError.message : String(lastError ?? '');
    if (typeof window !== 'undefined' && isChunkLoadErrorMessage(errMsg)) {
      try {
        const lastReload = Number(window.sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY) || '0');
        const now = Date.now();
        if (!lastReload || now - lastReload > 30000) {
          window.sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(now));
          window.location.reload();
          // Keep pending briefly while browser navigates to fresh chunk manifest
          return await new Promise<{ default: T }>(() => {});
        }
      } catch {
        // ignore storage errors and fall through to ErrorBoundary
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Failed to load route module after automatic retries');
  });
}
