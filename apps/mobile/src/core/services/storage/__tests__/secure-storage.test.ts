import * as SecureStore from 'expo-secure-store';
import { secureStorage } from '../secure-storage';

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(async () => undefined),
  getItemAsync: jest.fn(async () => null),
  deleteItemAsync: jest.fn(async () => undefined),
}));

/** Every key deleteItemAsync was asked for, in no particular order. */
const deleted = (): string[] =>
  (SecureStore.deleteItemAsync as jest.Mock).mock.calls.map(([name]) => name as string);

describe('secureStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('clearSession', () => {
    it('removes the session keys, the user name among them', async () => {
      await secureStorage.clearSession();

      expect(deleted()).toEqual(
        expect.arrayContaining([
          'auth.access_token',
          'auth.refresh_token',
          'auth.user_uuid',
          'auth.creator_uuid',
          'auth.user_name',
        ]),
      );
    });

    it('leaves the setup keys alone, so the device is still set up', async () => {
      await secureStorage.clearSession();

      expect(deleted()).not.toContain('setup.location_uuid');
      expect(deleted()).not.toContain('setup.basic_credential');
    });
  });
});
