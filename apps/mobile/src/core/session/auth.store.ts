import { create } from 'zustand';
import type { ApiResult } from '@ezazi/api-client';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { sessionApi, type LoginResponse } from '@/core/session/session.api';
import { logApiError } from '@/core/api/errors/logApiError';
import {
  ensureServerConfig,
  refreshConfig,
  startConfigSync,
  waitForConfigHydration,
} from '@/core/config/published/runtime/configStore';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { teardownDb } from '@/core/db/teardown';
import { isJwtExpired } from '@/core/utils/jwt';
import { logger } from '@/core/utils/logger';

export type AuthStatus = 'unknown' | 'needsSetup' | 'needsLogin' | 'authenticated';

export const SPLASH_MIN_MS = 3_000;

interface AuthState {
  status: AuthStatus;
  userUuid: string | null;
  role: string | null;
  /** A device not yet set up could not reach the config server: Splash offers Retry. */
  configUnreachable: boolean;
  bootstrap: () => Promise<void>;
  /** Splash's Retry: asks the config server again, then opens Setup. */
  retryFirstConfig: () => Promise<void>;
  /** Presentation (Setup/Login screens) calls this instead of sessionApi
   *  directly — see the boundaries/dependencies eslint rule + CLAUDE.md:
   *  screens go through a store, never the data layer, for auth/session calls. */
  login: (username: string, password: string) => Promise<ApiResult<LoginResponse>>;
  setAuthenticated: (userUuid: string, role: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'unknown',
  configUnreachable: false,
  userUuid: null,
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
      const [accessToken, refreshToken, userUuid] = await Promise.all([
        secureStorage.get('accessToken'),
        secureStorage.get('refreshToken'),
        secureStorage.get('userUuid'),
        new Promise<void>((resolve) => setTimeout(resolve, SPLASH_MIN_MS)),
        waitForConfigHydration(),
      ]);

      const isValid = !!accessToken && !!userUuid && !isJwtExpired(accessToken);
      if (isValid) {
        set({ status: 'authenticated', userUuid });
        return;
      }

      // Leftover userUuid/refreshToken from a prior login (even with a
      // missing/expired access token) means this device has been through
      // Setup before — send it to Login, not Setup. Nothing is cleared here:
      // only logout() and a failed background refresh ever wipe storage.
      const hasPriorSession = !!refreshToken || !!userUuid;
      if (hasPriorSession) set({ status: 'needsLogin' });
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
  login: async (username: string, password: string) => {
    // A stray leading/trailing space (keyboard autocomplete adds one) is never part of a username, and it would
    // fail the login and count toward the server's account lock (device-tested 2026-12-11).
    const result = await sessionApi.login({ username: username.trim(), password });

    if (result.ok) {
      const { accessToken, refreshToken, sessionId, user, provider } = result.data;
      await secureStorage.set('accessToken', accessToken);
      await secureStorage.set('refreshToken', refreshToken);
      // Obs creator (decided 2026-10-23, B2): the user uuid, as Android; cleared with the rest on logout.
      await secureStorage.set('creatorUuid', user.uuid);
      // provider.uuid (not the auth-gateway's own user.uuid) — matches Android's ProviderDAO
      // identity and the offline DB schema's creatoruuid/provideruuid record-attribution fields.
      // No role is stored: Android doesn't persist one from login either.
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
    // Result intentionally unused — server may be offline, we still clear local state.
    await sessionApi.logout();
    await secureStorage.clear();
    // Clinical data must not outlive the session: closes the connection,
    // deletes the .db file and invalidates both memos. Never throws.
    await teardownDb();
    // Forget DB readiness, so the next login re-runs schema init.
    useDbBootstrapStore.getState().reset();
    // 'needsLogin', not 'needsSetup' — this device has already been through
    // Setup once, so logging out should return to Login.
    set({ status: 'needsLogin', userUuid: null, role: null });
  },
}));

/**
 * Setup only once the server's config is here (first launch, like the Android FHW app): Setup needs
 * the network anyway. Until then the status stays 'unknown', so Splash stays up and offers Retry.
 */
async function openSetupWhenConfigReady(): Promise<void> {
  const ready = await ensureServerConfig();
  useAuthStore.setState(ready ? { status: 'needsSetup', configUnreachable: false } : { configUnreachable: true });
}
