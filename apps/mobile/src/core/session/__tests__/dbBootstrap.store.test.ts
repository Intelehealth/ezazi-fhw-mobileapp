import { ensureSchema } from '@/core/db/init';
import { appStateRepo, userCredentialsRepo } from '@/core/db/repositories';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { initialSync } from '@/core/sync/syncUtils';

jest.mock('@/core/db/init', () => ({ ensureSchema: jest.fn(), resetSchemaInit: jest.fn() }));
jest.mock('@/core/db/tx', () => ({
  // The repositories are mocked, so the handle never has to be real.
  transact: jest.fn((fn: (tx: unknown) => unknown) => fn({})),
}));
jest.mock('@/core/db/repositories', () => ({
  appStateRepo: { hasNeverPulled: jest.fn() },
  userCredentialsRepo: { replaceCurrentUser: jest.fn() },
}));
jest.mock('@/core/sync/syncUtils', () => ({ initialSync: jest.fn() }));
jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn(), set: jest.fn(), remove: jest.fn(), clearSession: jest.fn(), clearAll: jest.fn() },
}));
jest.mock('@/core/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { useDbBootstrapStore } from '../dbBootstrap.store';

/**
 * The phase machine: schema init, the credentials move, the first download, and
 * the guard that stops Home's effect running this twice. The repositories and
 * initialSync are mocked.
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
    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(false);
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

  it('runs the first download when nothing has been pulled yet', async () => {
    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(true);
    let phaseDuring = '';
    (initialSync as jest.Mock).mockImplementation(() => {
      phaseDuring = useDbBootstrapStore.getState().phase;
      return Promise.resolve(true);
    });

    await useDbBootstrapStore.getState().initialise();

    expect(initialSync).toHaveBeenCalledTimes(1);
    expect(phaseDuring).toBe('hydrating');
    expect(useDbBootstrapStore.getState().phase).toBe('ready');
  });

  it('goes to failed when the first download fails, and retries on the next mount', async () => {
    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(true);
    (initialSync as jest.Mock).mockResolvedValue(false);

    await useDbBootstrapStore.getState().initialise();
    expect(useDbBootstrapStore.getState().phase).toBe('failed');

    await useDbBootstrapStore.getState().initialise();
    expect(initialSync).toHaveBeenCalledTimes(2);
  });

  it('skips the first download once the cursor has moved', async () => {
    await useDbBootstrapStore.getState().initialise();

    expect(initialSync).not.toHaveBeenCalled();
    expect(useDbBootstrapStore.getState().phase).toBe('ready');
  });

  it('does not start a second first download while one is in flight', async () => {
    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(true);
    let secondMount: Promise<void> | undefined;
    (initialSync as jest.Mock).mockImplementationOnce(() => {
      // A remount lands while the first download is still running.
      secondMount = useDbBootstrapStore.getState().initialise();
      return Promise.resolve(true);
    });

    await useDbBootstrapStore.getState().initialise();
    await secondMount;

    expect(initialSync).toHaveBeenCalledTimes(1);
  });

  it('drops the late result of a run that a logout outlived', async () => {
    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(true);
    (initialSync as jest.Mock).mockImplementationOnce(() => {
      useDbBootstrapStore.getState().reset();
      return Promise.resolve(true);
    });

    await useDbBootstrapStore.getState().initialise();

    expect(useDbBootstrapStore.getState().phase).toBe('idle');
  });

  it("moves the next login's credentials row after such a logout", async () => {
    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(true);
    (initialSync as jest.Mock).mockImplementationOnce(() => {
      useDbBootstrapStore.getState().reset();
      return Promise.resolve(true);
    });
    await useDbBootstrapStore.getState().initialise();

    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(false);
    (secureStorage.get as jest.Mock).mockResolvedValue(JSON.stringify(ROW));
    await useDbBootstrapStore.getState().initialise();

    expect(userCredentialsRepo.replaceCurrentUser).toHaveBeenCalledWith(ROW, expect.anything());
    expect(useDbBootstrapStore.getState().phase).toBe('ready');
  });

  it('starts no first download when a logout lands during schema init', async () => {
    (appStateRepo.hasNeverPulled as jest.Mock).mockReturnValue(true);
    (ensureSchema as jest.Mock).mockImplementationOnce(async () => {
      useDbBootstrapStore.getState().reset();
    });

    await useDbBootstrapStore.getState().initialise();

    expect(initialSync).not.toHaveBeenCalled();
    expect(useDbBootstrapStore.getState().phase).toBe('idle');
  });

  it('sets no failed phase when a run a logout outlived throws', async () => {
    (ensureSchema as jest.Mock).mockImplementationOnce(async () => {
      useDbBootstrapStore.getState().reset();
      throw new Error('migration failed');
    });

    await useDbBootstrapStore.getState().initialise();

    expect(useDbBootstrapStore.getState().phase).toBe('idle');
  });
});
