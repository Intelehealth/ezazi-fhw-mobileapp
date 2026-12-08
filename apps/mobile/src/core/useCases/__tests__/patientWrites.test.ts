import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { patientRepo } from '@/core/db/repositories';
import { patient } from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';

import {
  createPatientWithAttributes,
  updatePatientWithAttributes,
  type UpdatePatientInput,
} from '../patientWrites';

/**
 * The patient writes, against a real SQLite engine. Each patient is seeded
 * through the create path, so the update is checked against the rows a real
 * registration leaves.
 */

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const GHOST_UUID = '0b1c2d3e-4f50-4a61-8b72-9c83d4e5f601';
const CREATOR_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

/** The form's columns, as a fresh literal — see UpdatePatientInput.patient. */
function formColumns(
  overrides: Partial<UpdatePatientInput['patient']> = {},
): UpdatePatientInput['patient'] {
  return {
    first_name: 'Asha',
    middle_name: '',
    last_name: 'Patil',
    date_of_birth: '1998-04-28',
    phone_number: '9876543210',
    address1: '12 Market Road',
    address2: '',
    city_village: 'Pune:Sinnar',
    state_province: 'Maharashtra',
    postal_code: '411038',
    country: 'India',
    patient_photo: null,
    ...overrides,
  };
}

function update(
  overrides: Partial<UpdatePatientInput> = {},
): UpdatePatientInput {
  return {
    patientUuid: PATIENT_UUID,
    patient: formColumns(),
    attributes: [],
    photo: null,
    ...overrides,
  };
}

describe('updatePatientWithAttributes', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
  });

  afterEach(() => ctx.close());

  /** Seeds the patient through the create path, with whatever extra columns a test needs. */
  function seed(extra: Partial<Parameters<typeof createPatientWithAttributes>[0]['patient']> = {}) {
    createPatientWithAttributes(
      {
        patientUuid: PATIENT_UUID,
        patient: { ...formColumns(), creatoruuid: CREATOR_UUID, dead: '0', ...extra },
        attributes: [],
        photo: null,
      },
      db,
    );
  }

  it("writes the form's columns and marks the row dirty", () => {
    seed();
    patientRepo.markPatientSynced(PATIENT_UUID, null, SYNC_CLEAN, db);

    updatePatientWithAttributes(update({ patient: formColumns({ first_name: 'Meera' }) }), db);

    const row = patientRepo.findByUuid(PATIENT_UUID, db);
    expect(row?.first_name).toBe('Meera');
    expect(row?.sync).toBe(SYNC_DIRTY);
  });

  it('leaves every other column alone', () => {
    seed({
      education_status: 'Graduate',
      economic_status: 'APL',
      dateCreated: '2026-11-25T09:15:00.000+0530',
    });
    patientRepo.markPatientSynced(PATIENT_UUID, '10001-2', SYNC_CLEAN, db);

    updatePatientWithAttributes(update({ patient: formColumns({ first_name: 'Meera' }) }), db);

    expect(patientRepo.findByUuid(PATIENT_UUID, db)).toMatchObject({
      education_status: 'Graduate',
      economic_status: 'APL',
      dateCreated: '2026-11-25T09:15:00.000+0530',
      openmrs_id: '10001-2',
      creatoruuid: CREATOR_UUID,
    });
  });

  it('throws, and writes nothing, for a patient that does not exist', () => {
    expect(() => updatePatientWithAttributes(update({ patientUuid: GHOST_UUID }), db)).toThrow(
      '[patientWrites] update of a patient that does not exist',
    );

    expect(db.select().from(patient).all()).toHaveLength(0);
  });
});
