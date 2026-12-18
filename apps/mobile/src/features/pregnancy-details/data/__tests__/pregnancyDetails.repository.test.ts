import { eq } from 'drizzle-orm';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { PROVIDER_ROLE_DOCTOR } from '@/core/db/constants/literals';
import { OBS_ADMISSION_DATE, OBS_PARITY } from '@/core/db/constants/obs';
import { FACILITY } from '@/core/db/constants/provider';
import { obsRepo, patientRepo, providerRepo } from '@/core/db/repositories';
import { providerAttribute, visit } from '@/core/db/schema';
import { VOIDED_NO } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { useAuthStore } from '@/core/session/auth.store';

import { packAdmissionValues, type PackedAdmissionValues } from '../../domain/admissionValues';
import { EMPTY_PREGNANCY_DETAILS_FORM } from '../../domain/pregnancyDetailsForm.schema';
import {
  listFacilityDoctors,
  readDateOfBirth,
  saveAdmission,
} from '../pregnancyDetails.repository';

/**
 * The feature's data seam against a real SQLite engine. Secure storage is
 * mocked: expo-secure-store has no store under Node.
 */

jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn() },
}));

// Packing has its own tests (admissionValues.test.ts). The rest of the module stays
// real: the form schema reads its constants.
jest.mock('../../domain/admissionValues', () => ({
  ...jest.requireActual<object>('../../domain/admissionValues'),
  packAdmissionValues: jest.fn(),
}));

const mockPack = packAdmissionValues as jest.MockedFunction<typeof packAdmissionValues>;

const mockGet = secureStorage.get as jest.Mock;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const LOCATION_UUID = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
const OTHER_LOCATION_UUID = 'cccccccc-dddd-4eee-8fff-aaaaaaaaaaaa';

const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const PROVIDER_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

const PACKED: PackedAdmissionValues = {
  [OBS_ADMISSION_DATE]: '12/12/2026',
  [OBS_PARITY]: '1,0',
};

let ctx: TestDb;
let db: DbHandle;

beforeEach(async () => {
  jest.clearAllMocks();
  ctx = await createTestDb();
  db = ctx.db;
});

afterEach(() => ctx.close());

/** A doctor with one live FACILITY attribute, as the pull leaves them. */
function seedDoctor(uuid: string, locationUuid: string): void {
  providerRepo.upsertMany(
    [
      {
        uuid,
        role: PROVIDER_ROLE_DOCTOR,
        given_name: 'Asha',
        family_name: 'Rao',
        useruuid: `user-${uuid}`,
      },
    ],
    db,
  );
  db.insert(providerAttribute)
    .values({
      uuid: `attr-${uuid}`,
      provideruuid: uuid,
      attributetypeuuid: FACILITY,
      value: locationUuid,
      voided: VOIDED_NO,
    })
    .run();
}

describe('listFacilityDoctors', () => {
  it('lists the doctors at the setup location only', async () => {
    mockGet.mockResolvedValue(LOCATION_UUID);
    seedDoctor('d1', LOCATION_UUID);
    seedDoctor('d2', OTHER_LOCATION_UUID);

    const doctors = await listFacilityDoctors(db);

    expect(mockGet).toHaveBeenCalledWith('locationUuid');
    expect(doctors.map((doctor) => doctor.uuid)).toEqual(['d1']);
  });

  it('gives [] when the device has no setup location', async () => {
    mockGet.mockResolvedValue(null);
    seedDoctor('d1', LOCATION_UUID);

    await expect(listFacilityDoctors(db)).resolves.toEqual([]);
  });
});

describe('readDateOfBirth', () => {
  it('gives the stored date of birth', () => {
    patientRepo.createPatient(
      PATIENT_UUID,
      { first_name: 'Asha', date_of_birth: '1998-04-28' },
      db,
    );

    expect(readDateOfBirth(PATIENT_UUID, db)).toBe('1998-04-28');
  });

  it('gives null for a patient that is not there', () => {
    expect(readDateOfBirth(PATIENT_UUID, db)).toBeNull();
  });
});

describe('saveAdmission', () => {
  const visits = () => db.select().from(visit).all();

  beforeEach(() => {
    useAuthStore.setState({ userUuid: PROVIDER_UUID });
    mockGet.mockResolvedValue(LOCATION_UUID);
    mockPack.mockReturnValue(PACKED);
  });

  it('packs the form and writes it under a new visit, giving its uuid', async () => {
    const visitUuid = await saveAdmission(PATIENT_UUID, EMPTY_PREGNANCY_DETAILS_FORM, db);

    expect(mockPack).toHaveBeenCalledWith(EMPTY_PREGNANCY_DETAILS_FORM);
    expect(db.select().from(visit).where(eq(visit.uuid, visitUuid)).get()).toMatchObject({
      patientuuid: PATIENT_UUID,
      locationuuid: LOCATION_UUID,
      creator: PROVIDER_UUID,
    });
    expect(obsRepo.getAdmissionValues(visitUuid, db)).toEqual(PACKED);
  });

  it('rejects and writes nothing when no one is signed in', async () => {
    useAuthStore.setState({ userUuid: null });

    await expect(saveAdmission(PATIENT_UUID, EMPTY_PREGNANCY_DETAILS_FORM, db)).rejects.toThrow(
      'signed-in provider',
    );
    expect(visits()).toEqual([]);
  });

  it('rejects and writes nothing when the device has no setup location', async () => {
    mockGet.mockResolvedValue(null);

    await expect(saveAdmission(PATIENT_UUID, EMPTY_PREGNANCY_DETAILS_FORM, db)).rejects.toThrow(
      'setup location',
    );
    expect(visits()).toEqual([]);
  });
});
