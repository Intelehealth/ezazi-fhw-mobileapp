import Constants from 'expo-constants';
import { clientConfig, type AppEnvironment } from './clients';

/**
 * Public, build-time env vars. Anything secret must NEVER live here —
 * use server-side env in the backend services instead.
 *
 * EXPO_PUBLIC_* vars are inlined into the JS bundle at build time.
 *
 * Server URLs are resolved as clientConfig × APP_ENV — each client defines
 * its own development/preview/production endpoints (src/config/clients);
 * this file just picks the right one for the current build.
 */
const APP_ENV = (process.env.EXPO_PUBLIC_APP_ENV ?? 'development') as AppEnvironment;
const servers = clientConfig.servers[APP_ENV] ?? clientConfig.servers.development;

export const env = {
  AUTH_GATEWAY_URL: servers.authGatewayUrl,
  /** OpenMRS and the sync middleware — see ServerUrls.serverUrl. */
  SERVER_URL: servers.serverUrl,
  PORTAL_URL: servers.portalUrl,
  WEBRTC_URL: servers.webrtcUrl,
  CONFIG_URL: servers.configUrl,
  /** The :3004 socket and user-settings server (the push token) — see ServerUrls.socketUrl. */
  SOCKET_URL: servers.socketUrl,

  APP_ENV,

  // FEATURE_FLAG_STAGE3 / FEATURE_FLAG_POSTPARTUM_MONITORING were here. Stage 3 is always on; for
  // Stage 4 use useFeature('stage4') from '@/core/config/published'.

  SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN ?? '',

  // Fake labour patient for local testing; never on in a release build.
  DEV_SEED: __DEV__ && process.env.EXPO_PUBLIC_DEV_SEED === 'true',

  APP_VERSION: Constants.expoConfig?.version ?? '0.0.0',
} as const;

export type Env = typeof env;
