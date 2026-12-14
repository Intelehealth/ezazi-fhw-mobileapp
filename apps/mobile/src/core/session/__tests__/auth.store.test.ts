import { teardownDb } from '@/core/db/teardown';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { sessionApi } from '@/core/session/session.api';
import { logApiError } from '@/core/api/errors/logApiError';

const mockStartConfigSync = jest.fn().mockResolvedValue(undefined);
const mockRefreshConfig = jest.fn().mockResolvedValue(undefined);
const mockWaitForConfigHydration = jest.fn(() => Promise.resolve());
const mockEnsureServerConfig = jest.fn(() => Promise.resolve(true));

jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn(), set: jest.fn(), clear: jest.fn() },
}));
jest.mock('@/core/session/session.api', () => ({
  sessionApi: { login: jest.fn(), logout: jest.fn() },
}));
jest.mock('@/core/api/errors/logApiError', () => ({
  logApiError: jest.fn(),
}));
jest.mock('@/core/config/published/runtime/configStore', () => ({
  startConfigSync: () => mockStartConfigSync(),
  refreshConfig: () => mockRefreshConfig(),
  waitForConfigHydration: () => mockWaitForConfigHydration(),
  ensureServerConfig: () => mockEnsureServerConfig(),
}));
jest.mock('@/core/db/teardown', () => ({ teardownDb: jest.fn() }));

import { SPLASH_MIN_MS, useAuthStore } from '../auth.store';
import { toBase64 } from '@/core/utils/base64';

// Builds a fake JWT with a given `exp` claim. decodeJwtPayload/isJwtExpired
// only read the payload — no real signature is needed for these tests.
// base64url, not base64: fromBase64() (used by decodeJwtPayload) accepts
// both, but a real JWT segment is always base64url.
function fakeJwt(exp: number): string {
  const base64url = (obj: unknown) =>
    toBase64(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${base64url({ alg: 'none' })}.${base64url({ exp })}.signature`;
}

describe('useAuthStore', () => {

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'unknown', userUuid: null, role: null, configUnreachable: false });
  });

  // ── bootstrap ────────────────────────────────────────────────────────────

  describe('bootstrap', () => {
    it('sets status to authenticated when a non-expired token and userUuid are stored', async () => {
      jest.useFakeTimers();
      const token = fakeJwt(Math.floor(Date.now() / 1000) + 3600);
      (secureStorage.get as jest.Mock).mockImplementation((key: string) =>
        Promise.resolve(key === 'accessToken' ? token : key === 'userUuid' ? 'user-1' : null),
      );

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(useAuthStore.getState().userUuid).toBe('user-1');
      jest.useRealTimers();
    });

    it('sets status to needsLogin when the stored token is expired', async () => {
      jest.useFakeTimers();
      const token = fakeJwt(Math.floor(Date.now() / 1000) - 3600);
      (secureStorage.get as jest.Mock).mockImplementation((key: string) =>
        Promise.resolve(key === 'accessToken' ? token : key === 'userUuid' ? 'user-1' : null),
      );

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsLogin');
      jest.useRealTimers();
    });

    it('sets status to needsLogin when the token is missing but a prior session left userUuid/refreshToken', async () => {
      jest.useFakeTimers();
      (secureStorage.get as jest.Mock).mockImplementation((key: string) =>
        Promise.resolve(key === 'userUuid' ? 'user-1' : null),
      );

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsLogin');
      jest.useRealTimers();
    });

    it('sets status to needsSetup when nothing is stored', async () => {
      jest.useFakeTimers();
      (secureStorage.get as jest.Mock).mockResolvedValue(null);

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsSetup');
      jest.useRealTimers();
    });

    it('sets status to needsSetup when secure storage throws', async () => {
      jest.useFakeTimers();
      (secureStorage.get as jest.Mock).mockRejectedValue(new Error('keystore locked'));

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsSetup');
      jest.useRealTimers();
    });

    it('starts the published-config sync without waiting for it (a server that never answers)', async () => {
      jest.useFakeTimers();
      (secureStorage.get as jest.Mock).mockResolvedValue(null);
      mockStartConfigSync.mockReturnValueOnce(new Promise(() => {}));

      const done = useAuthStore.getState().bootstrap();
      expect(mockStartConfigSync).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await done;

      expect(useAuthStore.getState().status).toBe('needsSetup');
      jest.useRealTimers();
    });

    it('routes only once the cached config is in, waiting inside the splash minimum', async () => {
      jest.useFakeTimers();
      (secureStorage.get as jest.Mock).mockResolvedValue(null);
      let hydrated: () => void = () => {};
      mockWaitForConfigHydration.mockReturnValueOnce(new Promise<void>((resolve) => (hydrated = resolve)));

      const done = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      // The cap (HYDRATION_WAIT_MS) is inside waitForConfigHydration; here the cache is still loading.
      expect(useAuthStore.getState().status).toBe('unknown');
      hydrated();
      await done;

      expect(useAuthStore.getState().status).toBe('needsSetup');
      jest.useRealTimers();
    });

    it('on a device not yet set up, stays on Splash with Retry until the config server answers', async () => {
      jest.useFakeTimers();
      (secureStorage.get as jest.Mock).mockResolvedValue(null);
      mockEnsureServerConfig.mockResolvedValueOnce(false);

      const done = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await done;
      expect(useAuthStore.getState()).toMatchObject({ status: 'unknown', configUnreachable: true });

      mockEnsureServerConfig.mockResolvedValueOnce(true);
      await useAuthStore.getState().retryFirstConfig();
      expect(useAuthStore.getState()).toMatchObject({ status: 'needsSetup', configUnreachable: false });
      jest.useRealTimers();
    });

    it('never waits for the config server once the device has been set up (offline-first)', async () => {
      jest.useFakeTimers();
      (secureStorage.get as jest.Mock).mockImplementation((key: string) => Promise.resolve(key === 'userUuid' ? 'user-1' : null));

      const done = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await done;

      expect(useAuthStore.getState().status).toBe('needsLogin');
      expect(mockEnsureServerConfig).not.toHaveBeenCalled();
      jest.useRealTimers();
    });
  });

  // ── login ────────────────────────────────────────────────────────────────

  describe('login', () => {
    it('sends the username without stray leading or trailing spaces', async () => {
      (sessionApi.login as jest.Mock).mockResolvedValue({ ok: false, error: { kind: 'api' } });

      await useAuthStore.getState().login('  nurse1 ', 'fixture-pw1');

      expect(sessionApi.login).toHaveBeenCalledWith({ username: 'nurse1', password: 'fixture-pw1' });
    });

    it('persists tokens and marks the store authenticated on success', async () => {
      (sessionApi.login as jest.Mock).mockResolvedValue({
        ok: true,
        data: {
          accessToken: 'access-1',
          refreshToken: 'refresh-1',
          sessionId: 'session-1',
          user: { uuid: 'user-1', username: 'nurse1', roles: ['fhw'] },
          provider: { uuid: 'provider-1' },
        },
      });

      const result = await useAuthStore.getState().login('nurse1', 'fixture-pw1');

      expect(result.ok).toBe(true);
      expect(secureStorage.set).toHaveBeenCalledWith('accessToken', 'access-1');
      expect(secureStorage.set).toHaveBeenCalledWith('refreshToken', 'refresh-1');
      expect(secureStorage.set).toHaveBeenCalledWith('userUuid', 'provider-1');
      expect(secureStorage.set).toHaveBeenCalledWith('creatorUuid', 'user-1');
      expect(useAuthStore.getState()).toMatchObject({
        status: 'authenticated',
        userUuid: 'provider-1',
      });
    });

    it('returns the failed result and logs it without changing auth state', async () => {
      const apiError = {
        kind: 'unauthorized',
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password',
      };
      (sessionApi.login as jest.Mock).mockResolvedValue({ ok: false, error: apiError });

      const result = await useAuthStore.getState().login('nurse1', 'wrong-password');

      expect(result).toEqual({ ok: false, error: apiError });
      expect(logApiError).toHaveBeenCalledWith('Login', apiError);
      expect(useAuthStore.getState().status).toBe('unknown');
    });
  });

  // ── setAuthenticated ─────────────────────────────────────────────────────

  describe('setAuthenticated', () => {
    it('persists the userUuid and marks the store authenticated', async () => {
      await useAuthStore.getState().setAuthenticated('user-2', 'fhw');

      expect(secureStorage.set).toHaveBeenCalledWith('userUuid', 'user-2');
      expect(useAuthStore.getState()).toMatchObject({
        status: 'authenticated',
        userUuid: 'user-2',
        role: 'fhw',
      });
    });

    it('asks for a newer published config after login', async () => {
      mockRefreshConfig.mockClear();
      await useAuthStore.getState().setAuthenticated('user-2', 'fhw');
      expect(mockRefreshConfig).toHaveBeenCalledTimes(1);
    });
  });

  // ── logout ───────────────────────────────────────────────────────────────

  describe('logout', () => {
    it('clears local state even when the server logout call fails', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: false, error: new Error('offline') });
      useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', role: 'fhw' });

      await useAuthStore.getState().logout();

      expect(secureStorage.clear).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState()).toMatchObject({
        status: 'needsLogin',
        userUuid: null,
        role: null,
      });
    });

    it('deletes the database, so clinical data does not outlive the session', async () => {
      // Without this the next user of the device inherits the previous one's rows.
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });

      await useAuthStore.getState().logout();

      expect(teardownDb).toHaveBeenCalledTimes(1);
    });

    it('keeps the published config: logout neither clears nor refetches it', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });

      await useAuthStore.getState().logout();

      expect(mockStartConfigSync).not.toHaveBeenCalled();
      expect(mockRefreshConfig).not.toHaveBeenCalled();
    });

    it('deletes the database even when the server logout call fails', async () => {
      // Offline logout is the common case for a field worker.
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: false, error: new Error('offline') });

      await useAuthStore.getState().logout();

      expect(teardownDb).toHaveBeenCalledTimes(1);
    });

    it('clears local state when the server logout call succeeds', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });
      useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', role: 'fhw' });

      await useAuthStore.getState().logout();

      expect(secureStorage.clear).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().status).toBe('needsLogin');
    });
  });

});
