import { env } from '@/core/config/env';
import { createAppApiClient } from './createAppApiClient';

/** One sync call's timeout: 60 s (Arpan, 2026-12-11). The legacy allows 600 s. */
export const SYNC_TIMEOUT_MS = 60_000;

/**
 * Pull, push and the profile image. Basic auth goes on each call, so there is
 * no bearer token and no refresh-on-401: a sync 401 must never end the session.
 * No overlay: a sync runs in the background and shows nothing (D14).
 */
export const syncClient = createAppApiClient(
  'sync',
  { baseURL: env.SERVER_URL, timeout: SYNC_TIMEOUT_MS },
  { showProgress: false },
);

// No cookies sent or kept, as the legacy OkHttp client (ApiClient.java:15).
// RN's XMLHttpRequest uses its shared cookie jar unless this is false.
syncClient.defaults.withCredentials = false;
