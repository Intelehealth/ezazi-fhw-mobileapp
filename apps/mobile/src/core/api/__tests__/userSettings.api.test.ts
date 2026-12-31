import { secureStorage } from '@/core/services/storage/secure-storage';
import { logger } from '@/core/utils/logger';

import { createAppApiClient } from '../createAppApiClient';
import { saveDeviceToken } from '../userSettings.api';

const mockPut = jest.fn().mockResolvedValue({ ok: true, data: {} });

jest.mock('@/core/config/env', () => ({ env: { SOCKET_URL: 'https://socket.test:3004' } }));
jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn().mockResolvedValue('access-1') },
}));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('../createAppApiClient', () => ({ createAppApiClient: jest.fn(() => ({})) }));
jest.mock('../responseHandler', () => ({
  createRequestMethods: () => ({ put: (...args: unknown[]) => mockPut(...args) }),
}));

// Made once, when userSettings.api.ts loads: read before beforeEach clears the mocks.
const clientCalls = (createAppApiClient as jest.Mock).mock.calls as [
  string,
  { baseURL: string; timeout: number; getAuthToken?: () => unknown; onUnauthorized?: unknown },
  { showProgress: boolean },
][];

beforeEach(() => jest.clearAllMocks());

describe('the user-settings client', () => {
  it('is built once, on the :3004 server, with a 7-second timeout and no overlay', () => {
    expect(clientCalls).toHaveLength(1);
    const [label, options, appOptions] = clientCalls[0];
    expect(label).toBe('userSettings');
    expect(options).toMatchObject({ baseURL: 'https://socket.test:3004', timeout: 7000 });
    expect(appOptions).toEqual({ showProgress: false });
  });

  it('sends the access token as Bearer and has no refresh handler (a refused token must not end the session)', async () => {
    const [, options] = clientCalls[0];

    await expect(Promise.resolve(options.getAuthToken?.())).resolves.toBe('access-1');
    expect(secureStorage.get).toHaveBeenCalledWith('accessToken');
    expect(options.onUnauthorized).toBeUndefined();
  });
});

describe('saveDeviceToken', () => {
  it("PUTs the nurse's token to user_settings, as the legacy does", async () => {
    await saveDeviceToken('user-1', 'fcm-1', 'en');

    expect(mockPut).toHaveBeenCalledWith('/api/mindmap/user_settings', {
      user_uuid: 'user-1',
      data: { device_reg_token: 'fcm-1' },
      locale: 'en',
    });
  });

  it('sends nothing when the uuid or the token is empty', async () => {
    await saveDeviceToken('', 'fcm-1', 'en');
    await saveDeviceToken('user-1', '', 'en');

    expect(mockPut).not.toHaveBeenCalled();
  });

  it('logs a failed call and does not throw', async () => {
    const error = new Error('timeout');
    mockPut.mockResolvedValueOnce({ ok: false, error });

    await expect(saveDeviceToken('user-1', 'fcm-1', 'en')).resolves.toBeUndefined();
    expect(logger.info).toHaveBeenCalledWith(
      '[API] userSettings: save the device token failed',
      expect.objectContaining({ message: 'timeout' }),
    );
  });
});
