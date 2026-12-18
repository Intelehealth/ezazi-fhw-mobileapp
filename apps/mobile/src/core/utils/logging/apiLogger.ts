import type { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

import { env } from '@/core/config/env';
import { logger } from '@/core/utils/logger';

/**
 * Request/response logging for an axios instance, like OkHttp's
 * `HttpLoggingInterceptor` at BODY level: the route, the status, the time, and
 * the request, reply and error bodies (Arpan, 2026-12-16).
 *
 * Separate from `core/api/trackApiActivity`, which is the same shape of
 * interceptor pair but exists to drive the progress spinner and logs nothing.
 *
 * The credential is never printed: auth is reported as a kind, as Retrofit's
 * `redactHeader` would hide it. A body longer than `BODY_LIMIT` is cut, so a
 * pull page or a base64 photo does not bury every other line.
 */

/** Characters of a body printed before it is cut. */
export const BODY_LIMIT = 4000;

/** Start times, keyed on the config object axios carries through to the response. */
const started = new WeakMap<InternalAxiosRequestConfig, number>();

/** 'basic' / 'bearer' / 'none' — the KIND of credential, never the credential. */
function authKind(config: InternalAxiosRequestConfig): string {
  const header = config.headers?.Authorization;
  if (typeof header !== 'string' || header.length === 0) return 'none';
  const [scheme] = header.split(' ');
  return scheme.toLowerCase();
}

function route(config: InternalAxiosRequestConfig): string {
  return `${(config.method ?? 'get').toUpperCase()} ${config.url ?? '(no url)'}`;
}

function elapsedMs(config: InternalAxiosRequestConfig): number | undefined {
  const start = started.get(config);
  if (start === undefined) return undefined;
  started.delete(config);
  return Date.now() - start;
}

/** The body as text, cut at `BODY_LIMIT`; `undefined` when there is none. */
function body(data: unknown): string | undefined {
  if (data === undefined || data === null || data === '') return undefined;
  let text: string;
  try {
    text = typeof data === 'string' ? data : JSON.stringify(data);
  } catch {
    text = String(data);
  }
  if (text.length <= BODY_LIMIT) return text;
  return `${text.slice(0, BODY_LIMIT)}… (+${String(text.length - BODY_LIMIT)} more chars)`;
}

/** Only when the server sent one — axios does not compute it. */
function size(response: AxiosResponse): string | undefined {
  const length = response.headers?.['content-length'];
  return typeof length === 'string' ? `${length}b` : undefined;
}

/**
 * Registers the pair on `instance`. Call it AFTER `createApiClient()` so it
 * sits outside the refresh-on-401 interceptor: a retried request is then
 * logged on its own, which is what makes a silent refresh visible.
 *
 * **Debug builds only, and `__DEV__` is what guarantees it.** `APP_ENV` alone
 * does not: it comes from `EXPO_PUBLIC_APP_ENV`, which `env.ts` defaults to
 * `'development'` when unset, so a LOCAL release build reads `.env` and an EAS
 * *preview* build reports `'preview'` — both would have logged. `__DEV__` is
 * false in every release bundle whatever the env says, and being a
 * compile-time constant it lets the minifier drop this whole body. It is the
 * same gate expo-sqlite uses for its own devtools client
 * (`SQLiteDevToolsClient.ts:45`).
 *
 * The interceptors are not registered at all rather than registered and muted,
 * so a release build pays nothing per request either.
 */
export function logApiTraffic(instance: AxiosInstance, label: string): void {
  if (!__DEV__ || env.APP_ENV === 'production') return;

  instance.interceptors.request.use(
    (config) => {
      started.set(config, Date.now());
      logger.debug(`[${label}] → ${route(config)}`, { auth: authKind(config) });
      const sent = body(config.data);
      if (sent !== undefined) logger.debug(`[${label}] → body`, sent);
      return config;
    },
    (error: unknown) => {
      // Never sent, so there is no response to pair this with.
      logger.debug(`[${label}] ✕ request was never sent`, error);
      return Promise.reject(error);
    },
  );

  instance.interceptors.response.use(
    (response) => {
      logger.debug(`[${label}] ← ${String(response.status)} ${route(response.config)}`, {
        ms: elapsedMs(response.config),
        size: size(response),
      });
      const received = body(response.data);
      if (received !== undefined) logger.debug(`[${label}] ← body`, received);
      return response;
    },
    (error: unknown) => {
      const failure = error as AxiosError;
      const config = failure.config as InternalAxiosRequestConfig | undefined;

      logger.debug(`[${label}] ✕ ${String(failure.response?.status ?? failure.code ?? 'failed')}`, {
        route: config ? route(config) : undefined,
        ms: config ? elapsedMs(config) : undefined,
      });
      // The server's own reason for a 4xx or 5xx is in this body.
      const reason = body(failure.response?.data);
      if (reason !== undefined) logger.debug(`[${label}] ✕ body`, reason);
      return Promise.reject(error);
    },
  );
}
