import { create } from 'zustand';
import type { ApiResult } from '@ezazi/api-client';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { sessionApi, basicAuthHeader, type LoginResponse } from '@/core/session/session.api';
import { hashPassword } from '@/core/session/credentials';
import type { UserCredentialsRow } from '@/core/db/repositories';
import { logApiError } from '@/core/api/errors/logApiError';
import {
  ensureServerConfig,
  refreshConfig,
  startConfigSync,
  waitForConfigHydration,
} from '@/core/config/published/runtime/configStore';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { setSessionEndHandler, type SessionEndReason } from '@/core/session/sessionEnd';
import { syncBackground } from '@/core/sync/syncUtils';
import { isJwtExpired } from '@/core/utils/jwt';
import { logger } from '@/core/utils/logger';

export type AuthStatus = 'unknown' | 'needsSetup' | 'needsLogin' | 'authenticated';

/**
 * The location Setup captured. Declared here rather than imported, because
 * `features/auth`'s `LoginLocation` is a feature type and core may not import
 * a feature — it satisfies this structurally.
 *
 * The NAME is stored beside the uuid on Arpan's call: the legacy keeps both
 * (`SetupActivity.java:555-557`), and a uuid alone cannot be shown to anyone.
 */
export interface SetupLocation {
  uuid: string;
  display: string;
}

export const SPLASH_MIN_MS = 3_000;

interface AuthState {
  status: AuthStatus;
  userUuid: string | null;
  /** The logged-in user's display name, from the login reply. Null before login,
   *  and on a device logged in before this was added until its next login. */
  userName: string | null;
  role: string | null;
  /** A device not yet set up could not reach the config server: Splash offers Retry. */
  configUnreachable: boolean;
  bootstrap: () => Promise<void>;
  /** Splash's Retry: asks the config server again, then opens Setup. */
  retryFirstConfig: () => Promise<void>;
  /** Presentation (Setup/Login screens) calls this instead of sessionApi
   *  directly — see the boundaries/dependencies eslint rule + CLAUDE.md:
   *  screens go through a store, never the data layer, for auth/session calls.
   *
   *  `location` comes from Setup only. Login has no location field and needs
   *  none: logout leaves the device set up, so the stored one still stands. */
  login: (
    username: string,
    password: string,
    location?: SetupLocation,
  ) => Promise<ApiResult<LoginResponse>>;
  setAuthenticated: (userUuid: string, role: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'unknown',
  configUnreachable: false,
  userUuid: null,
  userName: null,
  role: null,

  /** Called from SplashScreen — decides where to route based on token state.
   *  Holds for at least SPLASH_MIN_MS so the splash is visible long enough.
   *
   *  No auth network call happens here (e.g. no silent refresh) — an expired
   *  access token routes straight to Login. The one wait on the network is a
   *  device not yet set up, which waits for its first config before Setup. That keeps this bounded and
   *  deterministic on poor connectivity; EZ-942's 401 interceptor in
   *  core/api/client.ts still transparently refreshes tokens once the user
   *  is back inside the app. */
  bootstrap: async () => {
    // Config: cache first, then the server. The splash waits for the cache only (capped, inside its
    // minimum time, so start-up is no slower), except on a device not yet set up, which waits for the
    // server's config before Setup (`openSetupWhenConfigReady`). It never throws.
    void startConfigSync();
    try {
      const [accessToken, userUuid, userName, locationUuid, basicCredential] = await Promise.all([
        secureStorage.get('accessToken'),
        secureStorage.get('userUuid'),
        secureStorage.get('userName'),
        secureStorage.get('locationUuid'),
        secureStorage.get('basicCredential'),
        new Promise<void>((resolve) => setTimeout(resolve, SPLASH_MIN_MS)),
        waitForConfigHydration(),
      ]);

      const isValid = !!accessToken && !!userUuid && !isJwtExpired(accessToken);
      if (isValid) {
        set({ status: 'authenticated', userUuid, userName });
        return;
      }

      // The SETUP keys answer "has this device been set up", because they are
      // the ones logout leaves alone. Asking the session keys — as this did —
      // meant asking about values endSession had just deleted, so an in-session
      // logout went to Login while a cold start after it went to Setup.
      const isSetUp = !!locationUuid && !!basicCredential;
      if (isSetUp) set({ status: 'needsLogin' });
      // Not set up: Setup opens only once the server's config is in, so Splash holds with Retry.
      else await openSetupWhenConfigReady();
    } catch {
      // SecureStore can throw on certain Android keystores (e.g. first-boot,
      // locked device, or manufacturer keystore errors). Nothing was read, so
      // there's no way to tell a prior session apart from a fresh device —
      // fall back to the safest option that always unblocks navigation.
      await openSetupWhenConfigReady();
    }
  },

  retryFirstConfig: async () => {
    set({ configUnreachable: false });
    await openSetupWhenConfigReady();
  },

  /** Username/password login — EZ-1097. Persists tokens and marks the store
   *  authenticated on success; the caller maps a failed ApiResult to whatever
   *  it wants to show (field errors, an error banner, …). */
  login: async (username: string, password: string, location?: SetupLocation) => {
    const result = await sessionApi.login({ username, password });

    if (result.ok) {
      const { accessToken, refreshToken, sessionId, user, provider } = result.data;
      await secureStorage.set('accessToken', accessToken);
      await secureStorage.set('refreshToken', refreshToken);

      // The name the greeting shows. Kept in the session so it is there before
      // the database exists.
      await secureStorage.set('userName', user.display);

      // This is the only moment the password exists, so everything derived
      // from it is minted here or not at all. The credential is what every
      // sync call authenticates with.
      await secureStorage.set('basicCredential', basicAuthHeader(username, password));

      // The rest is a handoff. tbl_user_credentials cannot be written here —
      // the database does not exist until Home runs ensureSchema() — so the
      // whole row waits in the keystore and Home moves it in. The legacy had
      // no such problem: its database always exists.
      const pending: UserCredentialsRow = {
        username: user.username,
        password: await hashPassword(password),
        creator_uuid_cred: user.uuid,
        chwname: user.display,
        provider_uuid_cred: provider.uuid,
      };
      await secureStorage.set('pendingCredentials', JSON.stringify(pending));

      // Setup only. Written before setAuthenticated, so the sync push has a
      // location when Home mounts, and bootstrap sees the device is set up.
      if (location) {
        await secureStorage.set('locationUuid', location.uuid);
        await secureStorage.set('locationName', location.display);
      }

      // Obs creator (decided 2026-10-23, B2): the user uuid, as Android; cleared with the rest on logout.
      await secureStorage.set('creatorUuid', user.uuid);
      // provider.uuid (not the auth-gateway's own user.uuid) — matches Android's ProviderDAO
      // identity and the offline DB schema's creatoruuid/provideruuid record-attribution fields.
      // No role is stored: Android doesn't persist one from login either.
      set({ userName: user.display });
      await get().setAuthenticated(provider.uuid, '');

      // Console-only — never shown on screen. Tokens intentionally omitted.
      logger.debug('[Auth] Login succeeded', {
        sessionId,
        userUuid: user.uuid,
        username: user.username,
        roles: user.roles,
        providerUuid: provider.uuid,
      });
    } else {
      // Console-only — never shown on screen, in dev or production builds.
      // The caller maps result.error to a friendly, translated message.
      logApiError('Login', result.error);
    }

    return result;
  },

  setAuthenticated: async (userUuid: string, role: string) => {
    await secureStorage.set('userUuid', userUuid);
    set({ status: 'authenticated', userUuid, role });
    void refreshConfig();
  },

  logout: async () => {
    // A sync in the background; logout never waits for it (Arpan, 2026-12-09).
    // Here, not in endSession: a token expiry ends the session too, and pushes nothing.
    syncBackground();
    // Result intentionally unused — server may be offline, we still clear local state.
    await sessionApi.logout();
    await endSession();
  },
}));

/**
 * The ONE teardown, whatever ended the session. A token expiring used to run
 * none of it: `client.ts` returned before its own catch, so the secrets and
 * the background work both outlived the session on that path.
 *
 * It does NOT delete the database. Logout follows the legacy
 * (`HomeActivity.java:1635-1646`), which clears nothing and walks to Login —
 * only Reset app destroys the local store. The practical reason is the first
 * sync: the archive is the whole location's data, and the pull cursor lives in
 * that database, so deleting it here would re-download everything on the next
 * login. See ARCHITECTURE_RULES §6 "DB lifecycle".
 */
async function endSession(): Promise<void> {
  await secureStorage.clearSession();
  // Readiness only: the schema survives, so the next login's Home mount re-runs
  // ensureSchema() (an applied migration is skipped) and re-checks the first sync.
  useDbBootstrapStore.getState().reset();
  // Moving OFF 'authenticated' is what stops the card alarms and the battery
  // guard: App.tsx gates useMonitorService and useBatteryGuard on this value,
  // and the monitor's effect calls stopMonitor() -> cardAlarm.stop(). Both
  // reasons land on Login: the setup keys were not touched.
  useAuthStore.setState({ status: 'needsLogin', userUuid: null, userName: null, role: null });
}

// `client.ts` cannot import this store without closing a cycle through
// session.api.ts, so the transport raises an event and this answers it.
setSessionEndHandler(async (reason: SessionEndReason) => {
  logger.info('[session] ending', reason);
  await endSession();
});

/**
 * Setup only once the server's config is here (first launch, like the Android FHW app): Setup needs
 * the network anyway. Until then the status stays 'unknown', so Splash stays up and offers Retry.
 */
async function openSetupWhenConfigReady(): Promise<void> {
  const ready = await ensureServerConfig();
  useAuthStore.setState(ready ? { status: 'needsSetup', configUnreachable: false } : { configUnreachable: true });
}
