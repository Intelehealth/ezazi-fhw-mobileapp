import '@/core/i18n';
import dayjs from 'dayjs';
import { eq } from 'drizzle-orm';

import { clientConfig } from '@/core/config/clients';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { patientAttributeTypes } from '@/core/db/constants';
import { imageRepo, patientRepo } from '@/core/db/repositories';
import { patientAttribute } from '@/core/db/schema';
import { VOIDED_YES } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';
import { useAuthStore } from '@/core/session/auth.store';

import type {
  AddressDraft,
  PersonalDraft,
} from '../../stores/registrationDraft.store';
import { saveRegistration, type RegistrationSnapshot } from '../registration.repository';
import { loadRegisteredPatient, loadRegistrationDraft } from '../patientSummary.repository';

/**
 * The read mapper against a real SQLite engine, with the WRITE mapper standing
 * in for the device.
 *
 * The first case is the one that matters: it saves a registration and reads it
 * straight back, so the two mappers are checked against each other rather than
 * against a fixture that agrees with whichever one was written last. Change
 * the city_village encoding on one side and this fails.
 */

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const PROVIDER_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const PHONE_ATTRIBUTE_UUID = 'cccccccc-dddd-4eee-8fff-aaaaaaaaaaaa';
const SECOND_PHONE_ATTRIBUTE_UUID = 'dddddddd-eeee-4fff-8aaa-bbbbbbbbbbbb';
const PHOTO_PATH = `file:///document/patient-photos/${PATIENT_UUID}.jpg`;

const BASE_PERSONAL: PersonalDraft = {
  firstName: 'Asha',
  middleName: '',
  lastName: 'Patil',
  dateOfBirth: '1998-04-28',
  age: '28',
  mobileNumber: '9876543210',
  alternateMobileNumber: '9123456780',
  photoPath: PHOTO_PATH,
};

const BASE_ADDRESS: AddressDraft = {
  state: 'Maharashtra',
  district: 'Pune',
  village: 'Sinnar',
  addressLine1: '12 Market Road',
  addressLine2: '',
  postalCode: '411038',
};

function snapshot(
  overrides: { personal?: Partial<PersonalDraft>; address?: Partial<AddressDraft> } = {},
): RegistrationSnapshot {
  return {
    mode: 'create',
    patientUuid: PATIENT_UUID,
    startedAt: '2026-11-25T09:15:00.000+0530',
    personal: { ...BASE_PERSONAL, ...overrides.personal },
    address: { ...BASE_ADDRESS, ...overrides.address },
    photo: null,
  };
}

/** Age is derived on every read, so the expectation has to be too. */
const ageOf = (dateOfBirth: string) => String(dayjs().diff(dayjs(dateOfBirth), 'year'));

/** Two phone rows, the second voided: only the server voids, so the test stands in. */
function seedTwoPhoneRows(on: DbHandle): void {
  patientRepo.createPatient(PATIENT_UUID, { first_name: 'Asha' }, on);
  const phone = (uuid: string, value: string) => ({
    uuid,
    patientuuid: PATIENT_UUID,
    person_attribute_type_uuid: patientAttributeTypes.ATTR_PHONE_NUMBER,
    value,
  });
  patientRepo.upsertPatientAttributesFromServer(
    [phone(PHONE_ATTRIBUTE_UUID, '9876543210'), phone(SECOND_PHONE_ATTRIBUTE_UUID, '9000000001')],
    on,
  );
  on.update(patientAttribute)
    .set({ voided: VOIDED_YES })
    .where(eq(patientAttribute.uuid, SECOND_PHONE_ATTRIBUTE_UUID))
    .run();
}

describe('loadRegisteredPatient', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    useAuthStore.setState({ userUuid: PROVIDER_UUID });
  });

  afterEach(() => ctx.close());

  // 1 -------------------------------------------------------------------------

  describe('the round trip', () => {
    it('reads back every line of a patient the write path saved', async () => {
      await saveRegistration(snapshot(), db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)).toEqual({
        name: 'Asha Patil',
        photoPath: PHOTO_PATH,
        // The snapshot brings no photo, so no image record and no version.
        photoVersion: null,
        gender: 'Female',
        dateOfBirth: '28 Apr 1998',
        age: ageOf('1998-04-28'),
        mobileNumber: '9876543210',
        alternateMobileNumber: '9123456780',
        country: clientConfig.countryName,
        state: 'Maharashtra',
        district: 'Pune',
        village: 'Sinnar',
        postalCode: '411038',
        fullAddress: '12 Market Road, Sinnar, Pune, Maharashtra, 411038',
      });
    });

    /**
     * The case above saves a patient with no middle name and no second address
     * line - BASE_PERSONAL and BASE_ADDRESS carry both as '' - so it already
     * pins the DROP side of both joins: one space between the two name parts
     * rather than two, and no stray ', ' where the second line would have been.
     *
     * This is the KEEP side, and it has to pass non-empty values in to be one.
     * Overriding them with '' would restate the fixtures and save an identical
     * patient, which is what this case used to do.
     */
    it('keeps a middle name and a second address line when the patient has them', async () => {
      await saveRegistration(
        snapshot({
          personal: { middleName: 'Ravi' },
          address: { addressLine2: 'Near Bus Stand' },
        }),
        db,
      );

      const summary = loadRegisteredPatient(PATIENT_UUID, db);

      expect(summary?.name).toBe('Asha Ravi Patil');
      expect(summary?.fullAddress).toBe(
        '12 Market Road, Near Bus Stand, Sinnar, Pune, Maharashtra, 411038',
      );
    });
  });

  // 2 -------------------------------------------------------------------------

  describe('city_village', () => {
    it('splits the encoded pair back into district and village', async () => {
      await saveRegistration(snapshot(), db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)).toMatchObject({
        district: 'Pune',
        village: 'Sinnar',
      });
    });

    it('reads a bare village as a village with no district', async () => {
      // A state with no district list stores the village on its own.
      await saveRegistration(snapshot({ address: { district: '' } }), db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)).toMatchObject({
        district: '',
        village: 'Sinnar',
      });
    });
  });

  // 3 -------------------------------------------------------------------------

  describe('gender', () => {
    it('shows the word, never the stored letter', () => {
      patientRepo.createPatient(PATIENT_UUID, { first_name: 'Asha' }, db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)?.gender).toBe('Female');
    });
  });

  // 4 -------------------------------------------------------------------------

  describe('the alternate number', () => {
    it("is '' when the attribute row was never written, never null", async () => {
      // The write path SKIPS a blank alternate number rather than storing an
      // empty attribute row, so this is the normal case, not an edge one.
      await saveRegistration(snapshot({ personal: { alternateMobileNumber: '' } }), db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)?.alternateMobileNumber).toBe('');
    });
  });

  describe('the mobile number', () => {
    it('comes from the attribute row a pull wrote, not from the column', () => {
      // A pulled patient carries its phone only as an attribute row.
      patientRepo.createPatient(PATIENT_UUID, { first_name: 'Asha' }, db);
      patientRepo.upsertPatientAttributesFromServer(
        [
          {
            uuid: PHONE_ATTRIBUTE_UUID,
            patientuuid: PATIENT_UUID,
            person_attribute_type_uuid: patientAttributeTypes.ATTR_PHONE_NUMBER,
            value: '9876543210',
          },
        ],
        db,
      );

      expect(loadRegisteredPatient(PATIENT_UUID, db)?.mobileNumber).toBe('9876543210');
    });

    it('takes the last row of the type, voided included, as the legacy does', () => {
      seedTwoPhoneRows(db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)?.mobileNumber).toBe('9000000001');
    });
  });

  // 5 -------------------------------------------------------------------------

  describe('a date of birth that will not parse', () => {
    it('is handed back as it was stored, with no age beside it', () => {
      // Neither the pull nor the screen writes this, but the read must still cope.
      //
      // 'NA' and not prose: dayjs falls back to the JS Date parser, which
      // reads 'sometime in 1998' as 1 Jan 1998 and calls it valid. Only a
      // string Date itself rejects reaches the raw-value branch.
      patientRepo.createPatient(PATIENT_UUID, { date_of_birth: 'NA' }, db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)).toMatchObject({
        dateOfBirth: 'NA',
        age: '',
      });
    });
  });

  // 6 -------------------------------------------------------------------------

  describe('a uuid with no patient behind it', () => {
    it('returns null', () => {
      expect(loadRegisteredPatient('ghost', db)).toBeNull();
    });
  });

  describe('the photo version', () => {
    it("carries the image record's time as the photo version", async () => {
      const savedAt = '2026-12-08T10:00:00.000+0530';
      await saveRegistration(snapshot(), db);
      imageRepo.upsertProfileImage(
        { patientUuid: PATIENT_UUID, imagePath: PHOTO_PATH, savedAt },
        db,
      );

      expect(loadRegisteredPatient(PATIENT_UUID, db)?.photoVersion).toBe(savedAt);
    });

    it('has no version with no image record', async () => {
      await saveRegistration(snapshot(), db);

      expect(loadRegisteredPatient(PATIENT_UUID, db)?.photoVersion).toBeNull();
    });
  });
});

describe('loadRegistrationDraft', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    useAuthStore.setState({ userUuid: PROVIDER_UUID });
  });

  afterEach(() => ctx.close());

  it('round-trips a saved registration', async () => {
    await saveRegistration(snapshot(), db);

    // ageOf, never a literal age: a literal turns this red on the next birthday.
    expect(loadRegistrationDraft(PATIENT_UUID, db)).toEqual({
      personal: { ...BASE_PERSONAL, age: ageOf(BASE_PERSONAL.dateOfBirth) },
      address: BASE_ADDRESS,
    });
  });

  it("reads a never-written alternate number as ''", async () => {
    await saveRegistration(snapshot({ personal: { alternateMobileNumber: '' } }), db);

    expect(loadRegistrationDraft(PATIENT_UUID, db)?.personal.alternateMobileNumber).toBe('');
  });

  it('loads the mobile number from the attribute row a pull wrote', () => {
    patientRepo.createPatient(PATIENT_UUID, { first_name: 'Asha' }, db);
    patientRepo.upsertPatientAttributesFromServer(
      [
        {
          uuid: PHONE_ATTRIBUTE_UUID,
          patientuuid: PATIENT_UUID,
          person_attribute_type_uuid: patientAttributeTypes.ATTR_PHONE_NUMBER,
          value: '9876543210',
        },
      ],
      db,
    );

    expect(loadRegistrationDraft(PATIENT_UUID, db)?.personal.mobileNumber).toBe('9876543210');
  });

  it('finds a photo that is only in the image record', async () => {
    await saveRegistration(snapshot({ personal: { photoPath: '' } }), db);
    imageRepo.upsertProfileImage({ patientUuid: PATIENT_UUID, imagePath: '/img.jpg' }, db);

    expect(loadRegistrationDraft(PATIENT_UUID, db)?.personal.photoPath).toBe('/img.jpg');
  });

  it('reads no photo as null', async () => {
    await saveRegistration(snapshot({ personal: { photoPath: '' } }), db);

    expect(loadRegistrationDraft(PATIENT_UUID, db)?.personal.photoPath).toBeNull();
  });

  it('normalises a date of birth stored another way', async () => {
    await saveRegistration(snapshot({ personal: { dateOfBirth: '1998/04/28' } }), db);

    expect(loadRegistrationDraft(PATIENT_UUID, db)?.personal.dateOfBirth).toBe('1998-04-28');
  });

  it('gives an empty date and age when the stored date will not parse', async () => {
    await saveRegistration(snapshot({ personal: { dateOfBirth: 'not a date' } }), db);

    expect(loadRegistrationDraft(PATIENT_UUID, db)?.personal).toMatchObject({
      dateOfBirth: '',
      age: '',
    });
  });

  it('returns null for a patient that does not exist', () => {
    expect(loadRegistrationDraft('ghost', db)).toBeNull();
  });

  it('loads the last phone row, voided included, as the legacy edit form does', () => {
    seedTwoPhoneRows(db);

    expect(loadRegistrationDraft(PATIENT_UUID, db)?.personal.mobileNumber).toBe('9000000001');
  });
});
