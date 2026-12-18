import { secureStorage } from '@/core/services/storage/secure-storage';

jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: {
    get: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(),
    clearSession: jest.fn(),
    clearAll: jest.fn(),
  },
}));

import { readSyncAuth } from '../syncAuth';

/**
 * The credential is stored with its `Basic ` prefix. Anything that re-adds one
 * here would send `Basic Basic …` and every sync call would come back 401.
 */

const stored = (values: Record<string, string | null>) => (key: string) =>
  Promise.resolve(values[key] ?? null);

describe('readSyncAuth', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('hands back the location and the credential exactly as stored', async () => {
    (secureStorage.get as jest.Mock).mockImplementation(
      stored({ locationUuid: 'loc-1', basicCredential: 'Basic dXNlcjpwdw==' }),
    );

    const result = await readSyncAuth();

    expect(result).toEqual({
      ok: true,
      data: { locationUuid: 'loc-1', authorization: 'Basic dXNlcjpwdw==' },
    });
  });

  it('fails when setup never stored a location', async () => {
    (secureStorage.get as jest.Mock).mockImplementation(
      stored({ basicCredential: 'Basic dXNlcjpwdw==' }),
    );

    const result = await readSyncAuth();

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('api');
    expect(result.error.code).toBe('SETUP_INCOMPLETE');
  });

  it('fails when setup never stored a credential', async () => {
    (secureStorage.get as jest.Mock).mockImplementation(stored({ locationUuid: 'loc-1' }));

    const result = await readSyncAuth();

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('api');
    expect(result.error.code).toBe('SETUP_INCOMPLETE');
  });
});
