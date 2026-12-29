import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { logger } from '@/core/utils/logger';
import { checkEndShiftEntry } from '../endShiftEntry';

jest.mock('@/core/sync/networkConnectivityManager', () => ({ hasInternet: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockHasInternet = hasInternet as jest.MockedFunction<typeof hasInternet>;

describe('checkEndShiftEntry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // The legacy will not hand over offline (HomeActivity.java:538).
  it("says 'offline' with no internet", async () => {
    mockHasInternet.mockResolvedValue(false);

    await expect(checkEndShiftEntry()).resolves.toBe('offline');
  });

  // No visit is read: End Shift opens with an empty list when the nurse holds none.
  it("says 'open' when online", async () => {
    mockHasInternet.mockResolvedValue(true);

    await expect(checkEndShiftEntry()).resolves.toBe('open');
  });

  it('logs and returns null when the check fails', async () => {
    mockHasInternet.mockRejectedValue(new Error('the network state could not be read'));

    await expect(checkEndShiftEntry()).resolves.toBeNull();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});
