import { ApiError, failure, success, type ApiResult } from '@ezazi/api-client';
import { env } from '@/core/config/env';
import { logger } from '@/core/utils/logger';
import { createAppApiClient } from './createAppApiClient';
import { createRequestMethods } from './responseHandler';

/** The one place the app names this endpoint (eslint refuses the path anywhere else). */
const PUBLISHED_CONFIG_PATH = '/api/config/getPublishedConfig';

/** Largest response read (1 MiB of UTF-8), checked on the raw text before it is parsed. */
export const MAX_RESPONSE_BYTES = 1024 * 1024;
/** A response above this size still works but is logged: big lists belong in catalogues. */
export const WARN_RESPONSE_BYTES = 256 * 1024;

// Unauthenticated, like Android: config is fetched before login. `showProgress: false` keeps it off
// the overlay on purpose: this request runs in the background and must never block the screen.
const configClient = createAppApiClient('config', { baseURL: env.CONFIG_URL, timeout: 15_000 }, { showProgress: false });
const http = createRequestMethods(configClient);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** True for the HLD envelope; a bare document has no boolean `success` beside `data` or `error`. */
function isEnvelope(body: unknown): body is Record<string, unknown> {
  if (!isPlainObject(body) || typeof body.success !== 'boolean') return false;
  return body.success === false || 'data' in body || 'error' in body;
}

/**
 * The document inside the HLD envelope `{ success, data, error, meta }`, or the body itself when the
 * server sends the document bare. `success: false` is a failure carrying the server's message, also
 * when the error envelope has no `data` key.
 */
export function unwrapEnvelope(body: unknown): ApiResult<unknown> {
  if (isEnvelope(body)) {
    if (body.success) return success(body.data);
    const error = isPlainObject(body.error) ? body.error : {};
    const message = typeof error.message === 'string' ? error.message : 'The config server reported an error';
    return failure(new ApiError('api', message));
  }
  return success(body);
}

/** Size-checks and parses the raw response text. */
export function parseResponseText(text: unknown): ApiResult<unknown> {
  if (typeof text !== 'string') return unwrapEnvelope(text);
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_RESPONSE_BYTES) {
    return failure(new ApiError('api', `Config response is ${bytes} bytes, over ${MAX_RESPONSE_BYTES}`));
  }
  if (bytes > WARN_RESPONSE_BYTES) logger.warn(`[PublishedConfig] response is ${bytes} bytes; lists this big belong in catalogues`);
  try {
    return unwrapEnvelope(JSON.parse(text));
  } catch {
    return failure(new ApiError('api', 'Config response is not JSON'));
  }
}

/** The server document as sent. `@ezazi/services` (resolveConfig) decides whether it is usable. */
export async function fetchPublishedConfig(): Promise<ApiResult<unknown>> {
  if (env.APP_ENV === 'production' && !/^https:\/\//i.test(env.CONFIG_URL)) {
    return failure(new ApiError('api', 'Config server must use https in production'));
  }
  // Read as text so the size is checked before anything is parsed.
  const result = await http.get<string>(PUBLISHED_CONFIG_PATH, {
    responseType: 'text',
    transformResponse: (raw: unknown) => raw,
  });
  return result.ok ? parseResponseText(result.data) : result;
}
