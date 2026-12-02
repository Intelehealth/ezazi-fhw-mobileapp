import { ensureSchema } from '@/core/db/init';
import { userCredentialsRepo } from '@/core/db/repositories';
import { secureStorage } from '@/core/services/storage/secure-storage';

jest.mock('@/core/db/init', () => ({ ensureSchema: jest.fn(), resetSchemaInit: jest.fn() }));
jest.mock('@/core/db/tx', () => ({
  // The repositories are mocked, so the handle never has to be real.
  transact: jest.fn((fn: (tx: unknown) => unknown) => fn({})),
}));
jest.mock('@/core/db/repositories', () => ({
  userCredentialsRepo: { replaceCurrentUser: jest.fn() },
}));
jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn(), set: jest.fn(), remove: jest.fn(), clearSession: jest.fn(), clearAll: jest.fn() },
}));
jest.mock('@/core/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { useDbBootstrapStore } from '../dbBootstrap.store';

/**
 * No sync here — the module was removed 2026-12-02. What is left is what has
 * to keep working without it: schema init, the credentials move, and the phase
 * machine that stops Home's effect running this twice.
 *
 * The failure and re-entrancy cases used to be driven through the archive
 * download. They are driven through ensureSchema now, because that is the only
 * thing in initialise() that can still fail or take a tick.
 */

const ROW = {
  username: 'nurse1',
  password: 'hash-1',
  creator_uuid_cred: 'user-1',
  chwname: 'Nurse One',
  provider_uuid_cred: 'provider-1',
};

describe('useDbBootstrapStore.initialise', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useDbBootstrapStore.setState({ phase: 'idle' });
    (ensureSchema as jest.Mock).mockResolvedValue(undefined);
    (secureStorage.get as jest.Mock).mockResolvedValue(null);
  });

  it('applies the schema and goes ready', async () => {
    await useDbBootstrapStore.getState().initialise();

    expect(ensureSchema).toHaveBeenCalledTimes(1);
    expect(useDbBootstrapStore.getState().phase).toBe('ready');
  });

  it('moves the row login stashed into the table, then clears the key', async () => {
    (secureStorage.get as jest.Mock).mockResolvedValue(JSON.stringify(ROW));

    await useDbBootstrapStore.getState().initialise();

    expect(userCredentialsRepo.replaceCurrentUser).toHaveBeenCalledWith(ROW, expect.anything());
    expect(secureStorage.remove).toHaveBeenCalledWith('pendingCredentials');
  });

  it('writes no credentials row when login left nothing', async () => {
    await useDbBootstrapStore.getState().initialise();

    expect(userCredentialsRepo.replaceCurrentUser).not.toHaveBeenCalled();
    expect(secureStorage.remove).not.toHaveBeenCalled();
  });

  it('goes to failed when the schema cannot be applied', async () => {
    (ensureSchema as jest.Mock).mockRejectedValue(new Error('migration failed'));

    await useDbBootstrapStore.getState().initialise();

    expect(useDbBootstrapStore.getState().phase).toBe('failed');
  });

  it('retries on the next mount after a failure', async () => {
    (ensureSchema as jest.Mock).mockRejectedValueOnce(new Error('migration failed'));

    await useDbBootstrapStore.getState().initialise();
    await useDbBootstrapStore.getState().initialise();

    expect(ensureSchema).toHaveBeenCalledTimes(2);
    expect(useDbBootstrapStore.getState().phase).toBe('ready');
  });

  it('does not start a second run while one is in flight', async () => {
    // Home's effect runs on every mount. zustand's set is synchronous, so the
    // second caller sees 'preparing' and returns without redoing any of it.
    await Promise.all([
      useDbBootstrapStore.getState().initialise(),
      useDbBootstrapStore.getState().initialise(),
    ]);

    expect(ensureSchema).toHaveBeenCalledTimes(1);
  });

  it('does nothing once ready', async () => {
    useDbBootstrapStore.setState({ phase: 'ready' });

    await useDbBootstrapStore.getState().initialise();

    expect(ensureSchema).not.toHaveBeenCalled();
  });
});
