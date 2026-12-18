import { env } from '@/core/config/env';
import { ensureSchema } from '@/core/db/init';
import { appStateRepo, userCredentialsRepo } from '@/core/db/repositories';
import { runDevSeed, runDevVisitStart } from '@/core/db/seeds';
import { scanAndRearm } from '@/core/services/monitor/cardScheduler';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { initialSync } from '@/core/sync/syncUtils';

jest.mock('@/core/config/env', () => ({ env: { DEV_SEED: false } }));
jest.mock('@/core/db/init', () => ({ ensureSchema: jest.fn().mockResolvedValue(undefined), resetSchemaInit: jest.fn() }));
jest.mock('@/core/db/tx', () => ({
  // The repositories are mocked, so the handle never has to be real.
  transact: jest.fn((fn: (tx: unknown) => unknown) => fn({})),
}));
jest.mock('@/core/db/repositories', () => ({
  appStateRepo: { hasNeverPulled: jest.fn() },
  userCredentialsRepo: { replaceCurrentUser: jest.fn() },
}));
jest.mock('@/core/db/seeds', () => ({ runDevSeed: jest.fn(), runDevVisitStart: jest.fn() }));
jest.mock('@/core/sync/syncUtils', () => ({ initialSync: jest.fn() }));
jest.mock('@/core/services/monitor/cardScheduler', () => ({ scanAndRearm: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn(), set: jest.fn(), remove: jest.fn(), clearSession: jest.fn(), clearAll: jest.fn() },
}));
jest.mock('../writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { useDbBootstrapStore } from '../dbBootstrap.store';
import { readWriterIdentity } from '../writerIdentity';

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

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'user-1' };

const setDevSeed = (on: boolean) => {
  (env as { DEV_SEED: boolean }).DEV_SEED = on;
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

/** The DB bootstrap and the dev-only test-patient entry points (EXPO_PUBLIC_DEV_SEED). */
describe('dbBootstrap store', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setDevSeed(false);
    useDbBootstrapStore.getState().reset();
    (runDevSeed as jest.Mock).mockReturnValue('dev-visit');
    (runDevVisitStart as jest.Mock).mockReturnValue('live-visit');
    (readWriterIdentity as jest.Mock).mockResolvedValue(WRITER);
  });

  it('prepares the schema and seeds nothing outside dev seed builds', async () => {
    await useDbBootstrapStore.getState().initialise('provider-1');

    expect(ensureSchema).toHaveBeenCalledTimes(1);
    expect(runDevSeed).not.toHaveBeenCalled();
    expect(useDbBootstrapStore.getState()).toMatchObject({ phase: 'ready', devVisitUuid: null });
  });

  it('seeds the test patients once in dev seed builds and remembers the visit to open', async () => {
    setDevSeed(true);
    await useDbBootstrapStore.getState().initialise('provider-1');
    await useDbBootstrapStore.getState().initialise('provider-1');

    expect(runDevSeed).toHaveBeenCalledTimes(1);
    expect(runDevSeed).toHaveBeenCalledWith('provider-1');
    expect(useDbBootstrapStore.getState().devVisitUuid).toBe('dev-visit');
  });

  it('still gets the database ready when the dev seed fails', async () => {
    setDevSeed(true);
    (runDevSeed as jest.Mock).mockImplementation(() => {
      throw new Error('seed failed');
    });

    await useDbBootstrapStore.getState().initialise('provider-1');

    expect(useDbBootstrapStore.getState()).toMatchObject({ phase: 'ready', devVisitUuid: null });
  });

  it('starts the live test visit only in dev seed builds, as the logged-in writer, and reports a failure as null', async () => {
    await expect(useDbBootstrapStore.getState().startDevVisit()).resolves.toBeNull();
    expect(runDevVisitStart).not.toHaveBeenCalled();

    setDevSeed(true);
    await expect(useDbBootstrapStore.getState().startDevVisit()).resolves.toBe('live-visit');
    expect(runDevVisitStart).toHaveBeenCalledWith(WRITER);

    (runDevVisitStart as jest.Mock).mockImplementation(() => {
      throw new Error('write failed');
    });
    await expect(useDbBootstrapStore.getState().startDevVisit()).resolves.toBeNull();
  });

  it('arms the card alarm once the database is ready: the login scan may have run before it existed', async () => {
    await useDbBootstrapStore.getState().initialise('provider-1');

    expect(scanAndRearm).toHaveBeenCalledWith('visitStart');
  });

  it('arms the card alarm for the live test visit it starts', async () => {
    setDevSeed(true);
    await useDbBootstrapStore.getState().startDevVisit();

    expect(scanAndRearm).toHaveBeenCalledWith('visitStart');
  });

  it('starts nothing when no one is logged in', async () => {
    setDevSeed(true);
    (readWriterIdentity as jest.Mock).mockResolvedValue(null);

    await expect(useDbBootstrapStore.getState().startDevVisit()).resolves.toBeNull();
    expect(runDevVisitStart).not.toHaveBeenCalled();
  });
});
