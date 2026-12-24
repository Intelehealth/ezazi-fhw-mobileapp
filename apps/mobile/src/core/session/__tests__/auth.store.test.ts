import { teardownDb } from '@/core/db/teardown';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { sessionApi } from '@/core/session/session.api';
import { hashPassword } from '@/core/session/credentials';
import { logApiError } from '@/core/api/errors/logApiError';
import { syncBackground } from '@/core/sync/syncUtils';

const mockStartConfigSync = jest.fn().mockResolvedValue(undefined);
const mockRefreshConfig = jest.fn().mockResolvedValue(undefined);
const mockWaitForConfigHydration = jest.fn(() => Promise.resolve());
const mockEnsureServerConfig = jest.fn(() => Promise.resolve(true));

jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn(), set: jest.fn(), remove: jest.fn(), clearSession: jest.fn(), clearAll: jest.fn() },
}));
jest.mock('@/core/session/session.api', () => ({
  sessionApi: { login: jest.fn(), logout: jest.fn() },
  // Readable stand-in for base64, so assertions show which values went in.
  basicAuthHeader: (username: string, password: string) => `Basic ${username}:${password}`,
}));
jest.mock('@/core/session/credentials', () => ({
  hashPassword: jest.fn((password: string) => Promise.resolve(`hashed(${password})`)),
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
jest.mock('@/core/sync/syncUtils', () => ({ syncBackground: jest.fn() }));

import { SPLASH_MIN_MS, useAuthStore } from '../auth.store';
import { requestSessionEnd } from '../sessionEnd';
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
    useAuthStore.setState({ status: 'unknown', userUuid: null, userName: null, role: null, configUnreachable: false });
  });

  // ── bootstrap ────────────────────────────────────────────────────────────

  /** Only the keys a test names are present; every other key reads as absent. */
  function stored(values: Record<string, string>): void {
    (secureStorage.get as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(values[key] ?? null),
    );
  }

  /** What Setup leaves behind. Logout does not touch these. */
  const SET_UP = { locationUuid: 'loc-1', basicCredential: 'dXNlcjpwYXNz' };

  describe('bootstrap', () => {
    it('sets status to authenticated when a non-expired token and userUuid are stored', async () => {
      jest.useFakeTimers();
      const token = fakeJwt(Math.floor(Date.now() / 1000) + 3600);
      stored({ accessToken: token, userUuid: 'user-1', ...SET_UP });

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(useAuthStore.getState().userUuid).toBe('user-1');
      jest.useRealTimers();
    });

    it('brings back the stored user name, so the greeting has it before the database', async () => {
      jest.useFakeTimers();
      const token = fakeJwt(Math.floor(Date.now() / 1000) + 3600);
      stored({ accessToken: token, userUuid: 'user-1', userName: 'Nurse One', ...SET_UP });

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState()).toMatchObject({
        status: 'authenticated',
        userName: 'Nurse One',
      });
      jest.useRealTimers();
    });

    it('leaves the name null on a device logged in before the name was stored', async () => {
      jest.useFakeTimers();
      const token = fakeJwt(Math.floor(Date.now() / 1000) + 3600);
      stored({ accessToken: token, userUuid: 'user-1', ...SET_UP });

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(useAuthStore.getState().userName).toBeNull();
      jest.useRealTimers();
    });

    it('sets status to needsLogin when the stored token is expired', async () => {
      jest.useFakeTimers();
      const token = fakeJwt(Math.floor(Date.now() / 1000) - 3600);
      stored({ accessToken: token, userUuid: 'user-1', ...SET_UP });

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsLogin');
      jest.useRealTimers();
    });

    it('sends a logged-out but still set-up device to Login', async () => {
      // The bug this replaced: bootstrap asked the SESSION keys, which
      // endSession had just deleted. So an in-session logout went to Login and
      // a cold start after that same logout went to Setup — same device, same
      // action, two destinations.
      jest.useFakeTimers();
      stored(SET_UP);

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsLogin');
      jest.useRealTimers();
    });

    it('sends a device to Setup when the setup keys are absent, whatever the session left behind', async () => {
      jest.useFakeTimers();
      stored({ userUuid: 'user-1', refreshToken: 'refresh-1' });

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsSetup');
      jest.useRealTimers();
    });

    it('treats a half-written setup as not set up', async () => {
      // Both land in the same pass, so one without the other means that pass
      // was interrupted. Login would then have no credential to sync with.
      jest.useFakeTimers();
      stored({ locationUuid: 'loc-1' });

      const bootstrapping = useAuthStore.getState().bootstrap();
      await jest.advanceTimersByTimeAsync(SPLASH_MIN_MS);
      await bootstrapping;

      expect(useAuthStore.getState().status).toBe('needsSetup');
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
      // Set up = the SETUP keys, which logout leaves alone (not the session keys it clears).
      (secureStorage.get as jest.Mock).mockImplementation((key: string) =>
        Promise.resolve(key === 'locationUuid' || key === 'basicCredential' ? 'set-up' : null));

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
    const succeeds = () =>
      (sessionApi.login as jest.Mock).mockResolvedValue({
        ok: true,
        data: {
          accessToken: 'access-1',
          refreshToken: 'refresh-1',
          sessionId: 'session-1',
          user: { uuid: 'user-1', username: 'nurse1', display: 'Nurse One', roles: ['fhw'] },
          provider: { uuid: 'provider-1' },
        },
      });

    const written = (key: string): unknown =>
      (secureStorage.set as jest.Mock).mock.calls.find(([k]) => k === key)?.[1];

    it('persists tokens and marks the store authenticated on success', async () => {
      succeeds();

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

    it('keeps the display name in the session, for the greeting', async () => {
      succeeds();

      await useAuthStore.getState().login('nurse1', 'fixture-pw1');

      expect(secureStorage.set).toHaveBeenCalledWith('userName', 'Nurse One');
      expect(useAuthStore.getState().userName).toBe('Nurse One');
    });

    it('mints the basic credential, because this is the only moment the password exists', async () => {
      succeeds();

      await useAuthStore.getState().login('nurse1', 'fixture-pw1');

      expect(secureStorage.set).toHaveBeenCalledWith(
        'basicCredential',
        'Basic nurse1:fixture-pw1',
      );
    });

    it('leaves the whole credentials row for Home, hashed', async () => {
      // The database does not exist yet, so the row cannot be written here.
      succeeds();

      await useAuthStore.getState().login('nurse1', 'fixture-pw1');

      expect(JSON.parse(written('pendingCredentials') as string)).toEqual({
        username: 'nurse1',
        password: 'hashed(fixture-pw1)',
        creator_uuid_cred: 'user-1',
        chwname: 'Nurse One',
        provider_uuid_cred: 'provider-1',
      });
    });

    it('puts the hash in the row, never the password', async () => {
      succeeds();

      await useAuthStore.getState().login('nurse1', 'fixture-pw1');

      const pending = JSON.parse(written('pendingCredentials') as string) as { password: string };
      expect(hashPassword).toHaveBeenCalledWith('fixture-pw1');
      expect(pending.password).not.toBe('fixture-pw1');
    });

    it('stores no location when Login supplies none, so logout keeps the stored one', async () => {
      succeeds();

      await useAuthStore.getState().login('nurse1', 'fixture-pw1');

      expect(written('locationUuid')).toBeUndefined();
      expect(written('locationName')).toBeUndefined();
    });

    it('stores the location uuid and its name when Setup supplies one', async () => {
      succeeds();

      await useAuthStore
        .getState()
        .login('nurse1', 'fixture-pw1', { uuid: 'loc-1', display: 'Ward A' });

      expect(secureStorage.set).toHaveBeenCalledWith('locationUuid', 'loc-1');
      expect(secureStorage.set).toHaveBeenCalledWith('locationName', 'Ward A');
    });

    it('writes nothing to storage when the login fails', async () => {
      (sessionApi.login as jest.Mock).mockResolvedValue({ ok: false, error: { kind: 'unauthorized' } });

      await useAuthStore.getState().login('nurse1', 'wrong', { uuid: 'loc-1', display: 'Ward A' });

      expect(secureStorage.set).not.toHaveBeenCalled();
    });

    it('keeps the user name null when the login fails', async () => {
      (sessionApi.login as jest.Mock).mockResolvedValue({ ok: false, error: { kind: 'unauthorized' } });

      await useAuthStore.getState().login('nurse1', 'wrong');

      expect(useAuthStore.getState().userName).toBeNull();
      expect(written('userName')).toBeUndefined();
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

      expect(secureStorage.clearSession).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState()).toMatchObject({
        status: 'needsLogin',
        userUuid: null,
        role: null,
      });
    });

    it('drops the user name, so the next user never sees the last one', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });
      useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', userName: 'Nurse One', role: 'fhw' });

      await useAuthStore.getState().logout();

      expect(useAuthStore.getState().userName).toBeNull();
    });

    it('calls syncBackground once, before the server logout call', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });

      await useAuthStore.getState().logout();

      expect(syncBackground).toHaveBeenCalledTimes(1);
      expect((syncBackground as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
        (sessionApi.logout as jest.Mock).mock.invocationCallOrder[0],
      );
    });

    it('still syncs in the background and still ends the session when the server call fails', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({
        ok: false,
        error: new Error('offline'),
      });
      useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', role: 'fhw' });

      await useAuthStore.getState().logout();

      expect(syncBackground).toHaveBeenCalledTimes(1);
      expect(secureStorage.clearSession).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().status).toBe('needsLogin');
    });

    it('leaves the database alone, so the next login does not re-download the archive', async () => {
      // Logout follows the legacy and destroys nothing. The pull cursor lives
      // in this database, so deleting it here would make every logout cost a
      // full re-import of the location's data. Reset app is the destructive one.
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });

      await useAuthStore.getState().logout();

      expect(teardownDb).not.toHaveBeenCalled();
    });

    it('keeps the published config: logout neither clears nor refetches it', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });

      await useAuthStore.getState().logout();

      expect(mockStartConfigSync).not.toHaveBeenCalled();
      expect(mockRefreshConfig).not.toHaveBeenCalled();
    });

    it('leaves the database alone even when the server logout call fails', async () => {
      // Offline logout is the common case for a field worker.
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: false, error: new Error('offline') });

      await useAuthStore.getState().logout();

      expect(teardownDb).not.toHaveBeenCalled();
    });

    it('keeps the setup keys, so the device is still set up afterwards', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });

      await useAuthStore.getState().logout();

      expect(secureStorage.clearAll).not.toHaveBeenCalled();
    });

    it('clears local state when the server logout call succeeds', async () => {
      (sessionApi.logout as jest.Mock).mockResolvedValue({ ok: true, data: undefined });
      useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', role: 'fhw' });

      await useAuthStore.getState().logout();

      expect(secureStorage.clearSession).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().status).toBe('needsLogin');
    });
  });

  // ── session end ──────────────────────────────────────────────────────────

  describe('session end', () => {
    it('ends the session exactly as logout does when a token expires', async () => {
      // The whole point: a refresh failure used to clear nothing at all, so the
      // secrets and the background work both outlived the session on that path.
      useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', role: 'fhw' });

      await requestSessionEnd('tokenExpired');

      expect(secureStorage.clearSession).toHaveBeenCalledTimes(1);
      expect(teardownDb).not.toHaveBeenCalled();
      expect(useAuthStore.getState()).toMatchObject({
        status: 'needsLogin',
        userUuid: null,
        role: null,
      });
    });

    it('does not sync in the background on a token expiry, only on logout', async () => {
      await requestSessionEnd('tokenExpired');

      expect(syncBackground).not.toHaveBeenCalled();
    });

    it('does not call the server on a token expiry, only on logout', async () => {
      // There is no session left to end server-side, and the device is very
      // likely offline — that is usually why the refresh failed.
      await requestSessionEnd('tokenExpired');

      expect(sessionApi.logout).not.toHaveBeenCalled();
    });

    it('ends one session however many requests failed at once', async () => {
      useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', role: 'fhw' });

      await Promise.all([
        requestSessionEnd('tokenExpired'),
        requestSessionEnd('tokenExpired'),
        requestSessionEnd('tokenExpired'),
      ]);

      // clearSession, not teardownDb: the teardown no longer runs at all, so
      // the keystore wipe is the only thing left that ending a session does once.
      expect(secureStorage.clearSession).toHaveBeenCalledTimes(1);
    });
  });

});
