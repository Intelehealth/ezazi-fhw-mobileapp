import { eq } from 'drizzle-orm';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { patientAttributeTypes } from '@/core/db/constants';
import { imageRepo, patientRepo } from '@/core/db/repositories';
import { patient, patientAttribute } from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';

import {
  createPatientWithAttributes,
  updatePatientWithAttributes,
  type AttributeInput,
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
const PULLED_ATTRIBUTE_UUID = '1a2b3c4d-5e6f-4a70-8b81-92a3b4c5d6e7';
const VOIDED_ATTRIBUTE_UUID = '2b3c4d5e-6f70-4a81-9c92-a3b4c5d6e7f8';

const ALTERNATE = patientAttributeTypes.ATTR_ALTERNATE_NUMBER;

const OLD_PHOTO = `file:///document/patient-photos/${PATIENT_UUID}.jpg`;
const OLD_SAVED_AT = '2026-11-25T09:15:00.000+0530';
const NEW_SAVED_AT = '2026-12-08T10:00:00.000+0530';

/** The form's columns, as a fresh literal — see UpdatePatientInput.patient. */
function formColumns(
  overrides: Partial<UpdatePatientInput['patient']> = {},
): UpdatePatientInput['patient'] {
  return {
    first_name: 'Asha',
    middle_name: '',
    last_name: 'Patil',
    date_of_birth: '1998-04-28',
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
  function seed(
    extra: Partial<Parameters<typeof createPatientWithAttributes>[0]['patient']> = {},
    attributes: AttributeInput[] = [],
  ) {
    createPatientWithAttributes(
      {
        patientUuid: PATIENT_UUID,
        patient: { ...formColumns(), creatoruuid: CREATOR_UUID, dead: '0', ...extra },
        attributes,
        photo: null,
      },
      db,
    );
  }

  it('cannot be given the phone_number column', () => {
    // @ts-expect-error the phone is an attribute row (Arpan, 2026-12-09).
    formColumns({ phone_number: '9876543210' });
  });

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

  describe('attributes', () => {
    /** Every attribute row of the patient, voided ones included. */
    const attributeRows = () =>
      db.select().from(patientAttribute).where(eq(patientAttribute.patientuuid, PATIENT_UUID)).all();

    it('updates an attribute in place', () => {
      seed({}, [{ typeUuid: ALTERNATE, value: '9123456780' }]);
      const [before] = attributeRows();

      updatePatientWithAttributes(
        update({ attributes: [{ typeUuid: ALTERNATE, value: '9000000001' }] }),
        db,
      );

      const after = attributeRows();
      expect(after).toHaveLength(1);
      expect(after[0]).toMatchObject({ uuid: before.uuid, value: '9000000001' });
    });

    it('writes every live row of a type', () => {
      seed({}, [{ typeUuid: ALTERNATE, value: '9123456780' }]);
      // A second live row of the same type under another uuid, as the pull writes one.
      patientRepo.upsertPatientAttributesFromServer(
        [
          {
            uuid: PULLED_ATTRIBUTE_UUID,
            patientuuid: PATIENT_UUID,
            person_attribute_type_uuid: ALTERNATE,
            value: '9123456780',
          },
        ],
        db,
      );

      updatePatientWithAttributes(
        update({ attributes: [{ typeUuid: ALTERNATE, value: '9000000001' }] }),
        db,
      );

      const after = attributeRows();
      expect(after).toHaveLength(2);
      expect(after.map((row) => row.value)).toEqual(['9000000001', '9000000001']);
    });

    it('never writes into a voided row', () => {
      seed();
      db.insert(patientAttribute)
        .values({
          uuid: VOIDED_ATTRIBUTE_UUID,
          patientuuid: PATIENT_UUID,
          person_attribute_type_uuid: ALTERNATE,
          value: '9123456780',
          voided: 1,
        })
        .run();

      updatePatientWithAttributes(
        update({ attributes: [{ typeUuid: ALTERNATE, value: '9000000001' }] }),
        db,
      );

      const after = attributeRows();
      expect(after).toHaveLength(2);
      expect(after.find((row) => row.uuid === VOIDED_ATTRIBUTE_UUID)).toMatchObject({
        value: '9123456780',
        voided: 1,
      });
      expect(after.find((row) => row.uuid !== VOIDED_ATTRIBUTE_UUID)).toMatchObject({
        value: '9000000001',
        voided: 0,
      });
    });

    it("writes '' over an existing value", () => {
      seed({}, [{ typeUuid: ALTERNATE, value: '9123456780' }]);
      const [before] = attributeRows();

      updatePatientWithAttributes(update({ attributes: [{ typeUuid: ALTERNATE, value: '' }] }), db);

      const after = attributeRows();
      expect(after).toHaveLength(1);
      expect(after[0]).toMatchObject({ uuid: before.uuid, value: '' });
    });

    it('writes no row for a blank value when there was none', () => {
      seed();

      updatePatientWithAttributes(update({ attributes: [{ typeUuid: ALTERNATE, value: '' }] }), db);

      expect(attributeRows()).toHaveLength(0);
    });
  });

  describe('the image record', () => {
    it('touches the image record only with a photo', () => {
      seed();
      imageRepo.upsertProfileImage(
        { patientUuid: PATIENT_UUID, imagePath: OLD_PHOTO, savedAt: OLD_SAVED_AT },
        db,
      );

      updatePatientWithAttributes(update({ photo: null }), db);
      expect(imageRepo.findProfileImage(PATIENT_UUID, db)).toMatchObject({
        image_path: OLD_PHOTO,
        obs_time_date: OLD_SAVED_AT,
      });

      updatePatientWithAttributes(
        update({ photo: { path: OLD_PHOTO, savedAt: NEW_SAVED_AT } }),
        db,
      );
      expect(imageRepo.findProfileImage(PATIENT_UUID, db)).toMatchObject({
        image_path: OLD_PHOTO,
        obs_time_date: NEW_SAVED_AT,
      });
    });

    it('rolls everything back on a throw part-way', () => {
      seed({}, [{ typeUuid: ALTERNATE, value: '9123456780' }]);
      const spy = jest.spyOn(imageRepo, 'upsertProfileImage').mockImplementation(() => {
        throw new Error('x');
      });

      // Synchronous, so it throws rather than rejects.
      expect(() =>
        updatePatientWithAttributes(
          update({
            patient: formColumns({ first_name: 'Meera' }),
            attributes: [{ typeUuid: ALTERNATE, value: '9000000001' }],
            photo: { path: OLD_PHOTO, savedAt: NEW_SAVED_AT },
          }),
          db,
        ),
      ).toThrow('x');

      // jest.config.js does not restore mocks on its own.
      spy.mockRestore();

      expect(patientRepo.findByUuid(PATIENT_UUID, db)?.first_name).toBe('Asha');
      expect(
        db
          .select()
          .from(patientAttribute)
          .where(eq(patientAttribute.patientuuid, PATIENT_UUID))
          .all()
          .map((row) => row.value),
      ).toEqual(['9123456780']);
    });
  });
});
