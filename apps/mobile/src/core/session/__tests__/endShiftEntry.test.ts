import { getDb } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { logger } from '@/core/utils/logger';
import { checkEndShiftEntry } from '../endShiftEntry';

// expo-sqlite cannot load under Node. The repository has its own tests (visit.test.ts).
jest.mock('@/core/db', () => ({ getDb: jest.fn() }));
jest.mock('@/core/db/repositories', () => ({
  visitRepo: { findActiveVisitsByProvider: jest.fn() },
}));
jest.mock('@/core/sync/networkConnectivityManager', () => ({ hasInternet: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const DB = { name: 'the open database' } as unknown as ReturnType<typeof getDb>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockHasInternet = hasInternet as jest.MockedFunction<typeof hasInternet>;
const mockFind = visitRepo.findActiveVisitsByProvider as jest.MockedFunction<
  typeof visitRepo.findActiveVisitsByProvider
>;
type Visits = ReturnType<typeof visitRepo.findActiveVisitsByProvider>;

describe('checkEndShiftEntry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetDb.mockReturnValue(DB);
    mockHasInternet.mockResolvedValue(true);
    mockFind.mockReturnValue([]);
  });

  // The legacy checks the internet first (HomeActivity.java:538).
  it("says 'offline' with no internet, before reading any visit", async () => {
    mockHasInternet.mockResolvedValue(false);

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('offline');
    expect(mockFind).not.toHaveBeenCalled();
  });

  it("says 'noneHeld' when this nurse holds no open visit", async () => {
    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('noneHeld');
    expect(mockFind).toHaveBeenCalledWith('provider-1', DB);
  });

  it("says 'open' when this nurse holds an open visit", async () => {
    mockFind.mockReturnValue([{ uuid: 'visit-1' }] as unknown as Visits);

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('open');
  });

  it("says 'noneHeld' with no provider uuid, without reading", async () => {
    await expect(checkEndShiftEntry(null)).resolves.toBe('noneHeld');
    expect(mockFind).not.toHaveBeenCalled();
  });

  // Before the first sync makes the tables, the read throws; the legacy only prints it.
  it('logs and returns null when a check fails', async () => {
    mockFind.mockImplementation(() => {
      throw new Error('no such table: tbl_visit');
    });

    await expect(checkEndShiftEntry('provider-1')).resolves.toBeNull();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});
