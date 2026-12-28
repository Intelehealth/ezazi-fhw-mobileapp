import { getDb } from '@/core/db';
import { patientRepo, visitRepo } from '@/core/db/repositories';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { logger } from '@/core/utils/logger';
import { checkEndShiftEntry } from '../endShiftEntry';

// expo-sqlite cannot load under Node. The repository has its own tests (visit.test.ts).
jest.mock('@/core/db', () => ({ getDb: jest.fn() }));
jest.mock('@/core/db/repositories', () => ({
  patientRepo: { findByUuid: jest.fn() },
  visitRepo: { findActiveVisitsByProvider: jest.fn() },
}));
jest.mock('@/core/sync/networkConnectivityManager', () => ({ hasInternet: jest.fn() }));
// Only the phase is read; the real store pulls in the sync engine.
let mockPhase = 'ready';
jest.mock('@/core/session/dbBootstrap.store', () => ({
  useDbBootstrapStore: { getState: () => ({ phase: mockPhase }) },
}));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const DB = { name: 'the open database' } as unknown as ReturnType<typeof getDb>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockHasInternet = hasInternet as jest.MockedFunction<typeof hasInternet>;
const mockFind = visitRepo.findActiveVisitsByProvider as jest.MockedFunction<
  typeof visitRepo.findActiveVisitsByProvider
>;
type Visits = ReturnType<typeof visitRepo.findActiveVisitsByProvider>;
const mockFindPatient = patientRepo.findByUuid as jest.MockedFunction<
  typeof patientRepo.findByUuid
>;
type Patient = NonNullable<ReturnType<typeof patientRepo.findByUuid>>;

describe('checkEndShiftEntry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPhase = 'ready';
    mockGetDb.mockReturnValue(DB);
    mockHasInternet.mockResolvedValue(true);
    mockFind.mockReturnValue([]);
    mockFindPatient.mockReturnValue({ uuid: 'patient-1' } as unknown as Patient);
  });

  // The legacy checks the internet first (HomeActivity.java:538).
  it("says 'offline' with no internet, before reading any visit", async () => {
    mockHasInternet.mockResolvedValue(false);

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('offline');
    expect(mockFind).not.toHaveBeenCalled();
  });

  it("says 'offline' with no internet even while the database is not ready", async () => {
    mockHasInternet.mockResolvedValue(false);
    mockPhase = 'failed';

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('offline');
  });

  it("says 'offline' with no internet even with no provider uuid", async () => {
    mockHasInternet.mockResolvedValue(false);

    await expect(checkEndShiftEntry(null)).resolves.toBe('offline');
  });

  it("says 'noneHeld' when this nurse holds no open visit", async () => {
    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('noneHeld');
    expect(mockFind).toHaveBeenCalledWith('provider-1', DB);
  });

  it("says 'open' when this nurse holds an open visit", async () => {
    mockFind.mockReturnValue([{ uuid: 'visit-1', patientuuid: 'patient-1' }] as unknown as Visits);

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('open');
    expect(mockFindPatient).toHaveBeenCalledWith('patient-1', DB);
  });

  // End Shift's list leaves these out, so the check must not open an empty screen.
  it("says 'noneHeld' when the only held visit's patient is missing or voided", async () => {
    mockFind.mockReturnValue([{ uuid: 'visit-1', patientuuid: 'patient-1' }] as unknown as Visits);
    mockFindPatient.mockReturnValue(null);

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('noneHeld');
  });

  it("says 'noneHeld' when the only held visit has no patient uuid", async () => {
    mockFind.mockReturnValue([{ uuid: 'visit-1', patientuuid: null }] as unknown as Visits);

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('noneHeld');
    expect(mockFindPatient).not.toHaveBeenCalled();
  });

  // End Shift's list waits for a ready database (useActiveVisits), so the check does too.
  it.each(['idle', 'preparing', 'hydrating', 'failed'])(
    "says 'noneHeld' while the database is %s, without reading",
    async (phase) => {
      mockPhase = phase;
      mockFind.mockReturnValue([
        { uuid: 'visit-1', patientuuid: 'patient-1' },
      ] as unknown as Visits);

      await expect(checkEndShiftEntry('provider-1')).resolves.toBe('noneHeld');
      expect(mockFind).not.toHaveBeenCalled();
    },
  );

  it("says 'open' when any held visit can be listed, not only the first", async () => {
    mockFind.mockReturnValue([
      { uuid: 'visit-1', patientuuid: 'patient-gone' },
      { uuid: 'visit-2', patientuuid: 'patient-2' },
    ] as unknown as Visits);
    mockFindPatient.mockImplementation((uuid) =>
      uuid === 'patient-2' ? ({ uuid: 'patient-2' } as unknown as Patient) : null,
    );

    await expect(checkEndShiftEntry('provider-1')).resolves.toBe('open');
  });

  it("says 'noneHeld' with no provider uuid, without reading", async () => {
    await expect(checkEndShiftEntry(null)).resolves.toBe('noneHeld');
    expect(mockFind).not.toHaveBeenCalled();
  });

  // A read that throws is logged and gives null; the legacy only prints the error.
  it('logs and returns null when a check fails', async () => {
    mockFind.mockImplementation(() => {
      throw new Error('no such table: tbl_visit');
    });

    await expect(checkEndShiftEntry('provider-1')).resolves.toBeNull();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});
