import { getDb } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';
import { findOpenVisitUuid } from '../openVisit';

// expo-sqlite cannot load under Node. The repository has its own tests (visit.test.ts).
jest.mock('@/core/db', () => ({ getDb: jest.fn() }));
jest.mock('@/core/db/repositories', () => ({ visitRepo: { findActiveVisitUuid: jest.fn() } }));

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockFind = visitRepo.findActiveVisitUuid as jest.MockedFunction<
  typeof visitRepo.findActiveVisitUuid
>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const DB = { name: 'the open database' } as unknown as ReturnType<typeof getDb>;

describe('findOpenVisitUuid', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetDb.mockReturnValue(DB);
  });

  it("gives her open visit's uuid, read through the open database", () => {
    mockFind.mockReturnValue('visit-1');

    expect(findOpenVisitUuid(PATIENT_UUID)).toBe('visit-1');
    expect(mockFind).toHaveBeenCalledWith(PATIENT_UUID, DB);
  });

  it('gives null when she has none', () => {
    mockFind.mockReturnValue(null);

    expect(findOpenVisitUuid(PATIENT_UUID)).toBeNull();
  });

  it('reads again on every call: nothing is kept between taps', () => {
    mockFind.mockReturnValueOnce(null).mockReturnValueOnce('visit-1');

    expect(findOpenVisitUuid(PATIENT_UUID)).toBeNull();
    expect(findOpenVisitUuid(PATIENT_UUID)).toBe('visit-1');
    expect(mockGetDb).toHaveBeenCalledTimes(2);
  });
});
