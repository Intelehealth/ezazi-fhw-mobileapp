import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { syncForeground } from '@/core/sync/syncUtils';
import { syncNow } from '../manualSync';

jest.mock('@/core/session/dbBootstrap.store', () => ({
  useDbBootstrapStore: { getState: jest.fn() },
}));

jest.mock('@/core/sync/syncUtils', () => ({ syncForeground: jest.fn() }));

const initialise = jest.fn();

describe('syncNow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useDbBootstrapStore.getState as jest.Mock).mockReturnValue({ initialise });
    initialise.mockResolvedValue(undefined);
  });

  it('starts a sync', () => {
    (syncForeground as jest.Mock).mockResolvedValue(undefined);

    syncNow();

    expect(syncForeground).toHaveBeenCalledTimes(1);
  });

  it('asks the bootstrap to run again, so a failed first sync is retried', () => {
    (syncForeground as jest.Mock).mockResolvedValue(undefined);

    syncNow();

    expect(syncForeground).toHaveBeenCalledTimes(1);
    expect(initialise).toHaveBeenCalledTimes(1);
  });

  it('returns at once, without waiting for the sync', () => {
    initialise.mockReturnValue(new Promise<void>(() => {}));
    (syncForeground as jest.Mock).mockReturnValue(new Promise<void>(() => {}));

    expect(syncNow()).toBeUndefined();
  });
});
