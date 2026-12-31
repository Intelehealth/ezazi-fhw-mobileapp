import { ensureSchema } from '@/core/db/init';
import { showPatientsShifted, showServerMessage } from '@/core/services/notifications';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { syncForeground } from '@/core/sync/syncUtils';
import { logger } from '@/core/utils/logger';

import type { RemoteMessage } from '../fcmNative';
import { handleFcmTap, handleRemoteMessage } from '../handleMessage';

jest.mock('@/core/services/notifications', () => ({
  showServerMessage: jest.fn().mockResolvedValue(undefined),
  showPatientsShifted: jest.fn().mockResolvedValue(undefined),
  PATIENTS_SHIFTED_KIND: 'patientsShifted',
}));
jest.mock('@/core/db/init', () => ({ ensureSchema: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/core/sync/syncUtils', () => ({ syncForeground: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/core/services/storage/secure-storage', () => ({ secureStorage: { get: jest.fn() } }));
jest.mock('@/core/config/env', () => ({ env: { DEV_SEED: false } }));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

/** What secure storage holds; the real readWriterIdentity reads it. */
const session = (values: Record<string, string | null>) =>
  (secureStorage.get as jest.Mock).mockImplementation(async (key: string) => values[key] ?? null);
const loggedIn = () => session({ accessToken: 'access-1', userUuid: 'provider-1', creatorUuid: 'user-1' });

const serverPush: RemoteMessage = { data: { any: 'x' }, notification: { title: 'Ward update', body: 'Shift at 8' } };
const shiftData = {
  actionType: 'SHIFT_CHANGE',
  toHwUserUuid: 'user-1',
  assignorNurse: 'sunita',
  patients: 'Asha,Meena',
  visitIds: 'visit-1,visit-2',
  openMrsIds: 'ID-1,ID-2',
};

beforeEach(() => {
  jest.clearAllMocks();
  loggedIn();
});

describe('handleRemoteMessage', () => {
  it('shows nothing for a dropped push or one that waits for its screen', async () => {
    await handleRemoteMessage({ data: {} }, { appOpen: true });
    await handleRemoteMessage({ data: { actionType: 'TEXT_CHAT' } }, { appOpen: true });

    expect(showServerMessage).not.toHaveBeenCalled();
    expect(showPatientsShifted).not.toHaveBeenCalled();
    expect(syncForeground).not.toHaveBeenCalled();
  });

  it('shows nothing while logged out, as the legacy does', async () => {
    session({ accessToken: null, userUuid: 'provider-1', creatorUuid: 'user-1' });

    await handleRemoteMessage(serverPush, { appOpen: true });
    await handleRemoteMessage({ data: shiftData }, { appOpen: true });

    expect(showServerMessage).not.toHaveBeenCalled();
    expect(showPatientsShifted).not.toHaveBeenCalled();
    expect(syncForeground).not.toHaveBeenCalled();
  });

  it('with the app open, shows a server message with its own title and body', async () => {
    await handleRemoteMessage(serverPush, { appOpen: true });

    expect(showServerMessage).toHaveBeenCalledWith('Ward update', 'Shift at 8');
  });

  it('in the background, does not post again a push Android already showed', async () => {
    await handleRemoteMessage(serverPush, { appOpen: false });

    expect(showServerMessage).not.toHaveBeenCalled();
  });

  it('only logs the INVALIDATE_OFFLINE_LOGIN code: this app has no offline login', async () => {
    await handleRemoteMessage({ data: { any: 'x' }, notification: { body: 'INVALIDATE_OFFLINE_LOGIN' } }, { appOpen: true });

    expect(showServerMessage).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith('[fcm] INVALIDATE_OFFLINE_LOGIN ignored: this app has no offline login');
  });

  it('patients shifted to this nurse: shows it, then runs the full sync, the notification first', async () => {
    await handleRemoteMessage({ data: shiftData }, { appOpen: true });

    expect(showPatientsShifted).toHaveBeenCalledWith('Sunita', 2);
    expect(ensureSchema).toHaveBeenCalledTimes(1);
    expect(syncForeground).toHaveBeenCalledTimes(1);
    const shown = (showPatientsShifted as jest.Mock).mock.invocationCallOrder[0];
    const synced = (syncForeground as jest.Mock).mock.invocationCallOrder[0];
    expect(shown).toBeLessThan(synced);
  });

  it('patients shifted to another nurse: nothing at all', async () => {
    await handleRemoteMessage({ data: { ...shiftData, toHwUserUuid: 'user-2' } }, { appOpen: true });

    expect(showPatientsShifted).not.toHaveBeenCalled();
    expect(syncForeground).not.toHaveBeenCalled();
  });

  it('a data-only shift push in the background is posted, and syncs', async () => {
    await handleRemoteMessage({ data: shiftData }, { appOpen: false });

    expect(showPatientsShifted).toHaveBeenCalledTimes(1);
    expect(syncForeground).toHaveBeenCalledTimes(1);
  });

  it('a shift push Android already showed in the background is not posted again, but still syncs', async () => {
    await handleRemoteMessage({ data: shiftData, notification: { title: 'T', body: 'B' } }, { appOpen: false });

    expect(showPatientsShifted).not.toHaveBeenCalled();
    expect(syncForeground).toHaveBeenCalledTimes(1);
  });

  it('does not sync when the nurse logged out while the database was being prepared', async () => {
    (ensureSchema as jest.Mock).mockImplementationOnce(async () => {
      session({ accessToken: null, userUuid: 'provider-1', creatorUuid: 'user-1' });
    });

    await handleRemoteMessage({ data: shiftData }, { appOpen: true });

    expect(syncForeground).not.toHaveBeenCalled();
  });

  it('never throws: a failure is logged, and the shift notice was posted before the database step', async () => {
    (ensureSchema as jest.Mock).mockRejectedValueOnce(new Error('disk full'));

    await expect(handleRemoteMessage({ data: shiftData }, { appOpen: true })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('[fcm] could not handle a push', expect.any(Error));
    expect(showPatientsShifted).toHaveBeenCalledWith('Sunita', 2);
  });
});

describe('handleFcmTap', () => {
  it('a tap on a patients-shifted notification runs the full sync; any other tap does not', () => {
    const tap = { shownAt: '1', buttonId: 'default', opens: 'Home', params: {} };

    handleFcmTap({ ...tap, kind: 'serverMessage' });
    expect(syncForeground).not.toHaveBeenCalled();

    handleFcmTap({ ...tap, kind: 'patientsShifted' });
    expect(syncForeground).toHaveBeenCalledTimes(1);
  });
});
