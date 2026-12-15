import { syncForeground } from '@/core/sync/syncUtils';

jest.mock('@/core/sync/syncUtils', () => ({ syncForeground: jest.fn() }));

import { useHomeStore } from '../home.store';

describe('useHomeStore.syncNow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('starts a sync', () => {
    (syncForeground as jest.Mock).mockResolvedValue(undefined);

    useHomeStore.getState().syncNow();

    expect(syncForeground).toHaveBeenCalledTimes(1);
  });

  it('returns at once, without waiting for the sync', () => {
    (syncForeground as jest.Mock).mockReturnValue(new Promise<void>(() => {}));

    expect(useHomeStore.getState().syncNow()).toBeUndefined();
  });
});
