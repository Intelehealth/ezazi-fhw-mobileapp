import { saveDeviceToken } from '@/core/api/userSettings.api';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { logger } from '@/core/utils/logger';

import { getFcmToken } from '../fcmNative';
import { uploadDeviceToken } from '../tokenUpload';

jest.mock('@/core/api/userSettings.api', () => ({ saveDeviceToken: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../fcmNative', () => ({ getFcmToken: jest.fn().mockResolvedValue('fcm-token-1') }));
jest.mock('@/core/services/storage/secure-storage', () => ({ secureStorage: { get: jest.fn() } }));
jest.mock('@/core/config/env', () => ({ env: { DEV_SEED: false } }));
jest.mock('@/core/i18n', () => ({ i18n: { language: 'en' } }));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

/** What secure storage holds; the real readWriterIdentity reads it. */
const session = (values: Record<string, string | null>) =>
  (secureStorage.get as jest.Mock).mockImplementation(async (key: string) => values[key] ?? null);

beforeEach(() => jest.clearAllMocks());

describe('uploadDeviceToken', () => {
  it("saves this device's token for the nurse's USER uuid (never the provider uuid) and the app language", async () => {
    session({ accessToken: 'access-1', userUuid: 'provider-1', creatorUuid: 'user-1' });

    await uploadDeviceToken();

    expect(saveDeviceToken).toHaveBeenCalledWith('user-1', 'fcm-token-1', 'en');
  });

  it('sends nothing, and does not ask Firebase, without an access token', async () => {
    session({ accessToken: null, userUuid: 'provider-1', creatorUuid: 'user-1' });

    await uploadDeviceToken();

    expect(getFcmToken).not.toHaveBeenCalled();
    expect(saveDeviceToken).not.toHaveBeenCalled();
  });

  it('sends nothing without a logged-in nurse (no user uuid)', async () => {
    session({ accessToken: 'access-1', userUuid: 'provider-1', creatorUuid: null });

    await uploadDeviceToken();

    expect(getFcmToken).not.toHaveBeenCalled();
    expect(saveDeviceToken).not.toHaveBeenCalled();
  });

  it('never throws: a failure reading the token is logged', async () => {
    session({ accessToken: 'access-1', userUuid: 'provider-1', creatorUuid: 'user-1' });
    (getFcmToken as jest.Mock).mockRejectedValueOnce(new Error('no play services'));

    await expect(uploadDeviceToken()).resolves.toBeUndefined();
    expect(logger.info).toHaveBeenCalledWith('[fcm] could not upload the device token', expect.any(Error));
  });
});
