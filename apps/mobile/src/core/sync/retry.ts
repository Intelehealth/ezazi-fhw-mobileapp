import type { ApiErrorKind, ApiResult } from '@ezazi/api-client';

/** No reply, a timeout, or a 5xx. Every other kind comes back after one try. */
const RETRYABLE: ReadonlySet<ApiErrorKind> = new Set<ApiErrorKind>([
  'network',
  'timeout',
  'server',
]);

/** Before attempt 2, then attempt 3 (Arpan, 2026-12-11). Reset app waits on them. */
export const RETRY_DELAYS_MS = [2_000, 4_000] as const;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs `call` up to `attempts` times and returns the last result unchanged. A
 * reply that refused some rows is ok: true and is never retried. Build the push
 * body once, outside: the same request goes to every attempt and to savePushResponse.
 */
export async function withRetry<T>(
  call: () => Promise<ApiResult<T>>,
  attempts = 3,
): Promise<ApiResult<T>> {
  let result = await call();
  for (
    let tried = 1;
    tried < attempts && !result.ok && RETRYABLE.has(result.error.kind);
    tried += 1
  ) {
    await wait(RETRY_DELAYS_MS[Math.min(tried, RETRY_DELAYS_MS.length) - 1]);
    result = await call();
  }
  return result;
}
