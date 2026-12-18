import { eq } from 'drizzle-orm';

import { clientConfig } from '@/core/config/clients';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { patientAttributeTypes } from '@/core/db/constants';
import { imageRepo, patientRepo } from '@/core/db/repositories';
import { imageRecords, patient, patientAttribute } from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';
import { useAuthStore } from '@/core/session/auth.store';
import { readWriterIdentity } from '@/core/session/writerIdentity';

import type {
  AddressDraft,
  PersonalDraft,
  RegistrationMode,
} from '../../stores/registrationDraft.store';
import { saveRegistration, type RegistrationSnapshot } from '../registration.repository';

// The creator comes from the keystore, as the legacy's sessionManager.getCreatorID does.
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));

/**
 * The registration write, end to end against a real SQLite engine.
 *
 * `createTestDb` builds an in-memory database from the SHIPPED `drizzle/`
 * journal, so this fails if the migrations ever drift from `schema.ts` — the
 * rows asserted below are the rows a device would get.
 *
 * It drives `saveRegistration` with the `on` handle rather than mocking
 * `core/db`: nothing here is stubbed between the draft and the row.
 */

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const PROVIDER_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
/** Her OpenMRS user uuid: what the legacy stamps as the creator, not the provider uuid. */
const USER_UUID = 'cccccccc-dddd-4eee-8fff-aaaaaaaaaaaa';
const OTHER_PROVIDER_UUID = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
const STARTED_AT = '2026-11-25T09:15:00.000+0530';
const SAVED_AT = '2026-12-08T10:00:00.000+0530';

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

/** The two halves merge field-wise, so a test can change one and say so. */
function snapshot(
  overrides: {
    mode?: RegistrationMode;
    startedAt?: string | null;
    personal?: Partial<PersonalDraft>;
    address?: Partial<AddressDraft>;
    photo?: RegistrationSnapshot['photo'];
  } = {},
): RegistrationSnapshot {
  return {
    mode: overrides.mode ?? 'create',
    patientUuid: PATIENT_UUID,
    startedAt: overrides.startedAt === undefined ? STARTED_AT : overrides.startedAt,
    personal: { ...BASE_PERSONAL, ...overrides.personal },
    address: { ...BASE_ADDRESS, ...overrides.address },
    // The default is "a photo was taken", so every older test keeps its meaning.
    photo: overrides.photo === undefined ? { path: PHOTO_PATH, savedAt: SAVED_AT } : overrides.photo,
  };
}

describe('saveRegistration', () => {
  let ctx: TestDb;
  let db: DbHandle;

  const row = () => db.select().from(patient).where(eq(patient.uuid, PATIENT_UUID)).get();
  const attributes = () =>
    db.select().from(patientAttribute).where(eq(patientAttribute.patientuuid, PATIENT_UUID)).all();
  const valueOf = (typeUuid: string) =>
    attributes().find((a) => a.person_attribute_type_uuid === typeUuid)?.value;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    useAuthStore.setState({ userUuid: PROVIDER_UUID });
    (readWriterIdentity as jest.Mock).mockResolvedValue({
      providerUuid: PROVIDER_UUID,
      creatorUuid: USER_UUID,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    ctx.close();
  });

  describe('the patient row', () => {
    it('writes one row under the uuid the draft already minted', async () => {
      await saveRegistration(snapshot(), db);

      // The same uuid the photo on disk is named after, and the one the push
      // will send. Nothing re-mints at save time.
      expect(row()?.uuid).toBe(PATIENT_UUID);
    });

    it('maps the personal half onto its columns', async () => {
      await saveRegistration(snapshot(), db);

      expect(row()).toMatchObject({
        first_name: 'Asha',
        middle_name: '',
        last_name: 'Patil',
        date_of_birth: '1998-04-28',
      });
    });

    it('keeps the mobile number out of the phone_number column', async () => {
      await saveRegistration(snapshot(), db);

      // It lives in the attribute table instead (Arpan, 2026-12-09).
      expect(row()?.phone_number).toBeNull();
      expect(valueOf(patientAttributeTypes.ATTR_PHONE_NUMBER)).toBe('9876543210');
    });

    it('maps the address half, with country from config rather than the form', async () => {
      await saveRegistration(snapshot(), db);

      expect(row()).toMatchObject({
        address1: '12 Market Road',
        address2: '',
        state_province: 'Maharashtra',
        postal_code: '411038',
        country: clientConfig.countryName,
      });
    });

    it('folds district and village into city_village', async () => {
      await saveRegistration(snapshot(), db);

      // There is no district column. A state WITH districts stores the pair.
      expect(row()?.city_village).toBe('Pune:Sinnar');
    });

    it('stores the bare village when the state has no districts', async () => {
      await saveRegistration(snapshot({ address: { district: '' } }), db);

      expect(row()?.city_village).toBe('Sinnar');
    });

    it("writes gender 'F' without being asked, and age nowhere", async () => {
      await saveRegistration(snapshot(), db);

      // gender is a write-side constant of createPatient, not a form field;
      // age is derived and has no column at all.
      expect(row()?.gender).toBe('F');
      expect(Object.keys(row() ?? {})).not.toContain('age');
    });

    it("records the signed-in nurse's OpenMRS user uuid as the creator", async () => {
      // The legacy writes sessionManager.getCreatorID() here
      // (AddNewPatientActivity.java:132), which login sets from user.uuid.
      await saveRegistration(snapshot(), db);

      expect(row()?.creatoruuid).toBe(USER_UUID);
    });

    it('is born needing send', async () => {
      await saveRegistration(snapshot(), db);

      // SYNC_DIRTY is false, inverted from intuition. The push walks unsent
      // parents, so a clean row here would never be collected.
      expect(row()?.sync).toBe(SYNC_DIRTY);
    });

    it("leaves dead NULL on a create and writes '0' on an edit, as the legacy does", async () => {
      await saveRegistration(snapshot(), db);
      expect(row()?.dead).toBeNull();

      await saveRegistration(snapshot({ mode: 'edit' }), db);
      expect(row()?.dead).toBe('0');
    });

    it('stamps dateCreated in UTC as yyyy-MM-dd HH:mm:ss, as the legacy', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-15T04:30:00.000Z'));

      await saveRegistration(snapshot(), db);

      // AddNewPatientActivity.java:139 (Arpan, 2026-12-15).
      expect(row()?.dateCreated).toBe('2026-12-15 04:30:00');
    });

    it('keeps openmrs_id, creatoruuid and dateCreated on an edit', async () => {
      await saveRegistration(snapshot(), db);
      const dateCreated = row()?.dateCreated;
      patientRepo.markPatientSynced(PATIENT_UUID, '10001-2', SYNC_CLEAN, db);
      useAuthStore.setState({ userUuid: OTHER_PROVIDER_UUID });

      await saveRegistration(snapshot({ mode: 'edit' }), db);

      expect(row()).toMatchObject({
        openmrs_id: '10001-2',
        creatoruuid: USER_UUID,
        dateCreated,
      });
    });

    it('leaves a date of birth it cannot read alone on an edit', async () => {
      await saveRegistration(snapshot(), db);
      db.update(patient)
        .set({ date_of_birth: 'not a date' })
        .where(eq(patient.uuid, PATIENT_UUID))
        .run();

      // '' is what reading the patient back for an edit gives for this date.
      await saveRegistration(snapshot({ mode: 'edit', personal: { dateOfBirth: '' } }), db);

      expect(row()?.date_of_birth).toBe('not a date');
    });

    it('trims the names it was given', async () => {
      await saveRegistration(
        snapshot({ personal: { firstName: '  Asha  ', lastName: ' Patil ' } }),
        db,
      );

      // The schema validates a non-blank name but returns it untouched, so
      // the trim has to happen here or the spaces reach the column.
      expect(row()?.first_name).toBe('Asha');
      expect(row()?.last_name).toBe('Patil');
    });
  });

  describe('the attributes', () => {
    it('writes the alternate number', async () => {
      await saveRegistration(snapshot(), db);

      expect(valueOf(patientAttributeTypes.ATTR_ALTERNATE_NUMBER)).toBe('9123456780');
    });

    it('skips the alternate number when it was left blank', async () => {
      await saveRegistration(snapshot({ personal: { alternateMobileNumber: '' } }), db);

      // An empty attribute row resolves to nothing on read-back and ships an
      // empty value on push, so it is not written at all.
      expect(valueOf(patientAttributeTypes.ATTR_ALTERNATE_NUMBER)).toBeUndefined();
    });

    it("writes '' over a cleared alternate number on an edit", async () => {
      await saveRegistration(snapshot(), db);
      const before = attributes().find(
        (a) => a.person_attribute_type_uuid === patientAttributeTypes.ATTR_ALTERNATE_NUMBER,
      );

      await saveRegistration(
        snapshot({ mode: 'edit', personal: { alternateMobileNumber: '' } }),
        db,
      );

      const after = attributes().filter(
        (a) => a.person_attribute_type_uuid === patientAttributeTypes.ATTR_ALTERNATE_NUMBER,
      );
      expect(after).toEqual([expect.objectContaining({ uuid: before?.uuid, value: '' })]);
    });

    it('writes no alternate number row on an edit for a patient who never had one', async () => {
      await saveRegistration(snapshot({ personal: { alternateMobileNumber: '' } }), db);

      await saveRegistration(
        snapshot({ mode: 'edit', personal: { alternateMobileNumber: '' } }),
        db,
      );

      expect(valueOf(patientAttributeTypes.ATTR_ALTERNATE_NUMBER)).toBeUndefined();
    });

    it('writes the mobile number', async () => {
      await saveRegistration(snapshot(), db);

      // An attribute row, never tbl_patient.phone_number (Arpan, 2026-12-09).
      expect(valueOf(patientAttributeTypes.ATTR_PHONE_NUMBER)).toBe('9876543210');
    });

    it('skips the mobile number when it was left blank', async () => {
      await saveRegistration(snapshot({ personal: { mobileNumber: '' } }), db);

      expect(valueOf(patientAttributeTypes.ATTR_PHONE_NUMBER)).toBeUndefined();
    });

    it("writes '' over a cleared mobile number on an edit", async () => {
      await saveRegistration(snapshot(), db);
      const before = attributes().find(
        (a) => a.person_attribute_type_uuid === patientAttributeTypes.ATTR_PHONE_NUMBER,
      );

      await saveRegistration(snapshot({ mode: 'edit', personal: { mobileNumber: '' } }), db);

      const after = attributes().filter(
        (a) => a.person_attribute_type_uuid === patientAttributeTypes.ATTR_PHONE_NUMBER,
      );
      expect(after).toEqual([expect.objectContaining({ uuid: before?.uuid, value: '' })]);
    });

    it('writes no mobile number row on an edit for a patient who never had one', async () => {
      await saveRegistration(snapshot({ personal: { mobileNumber: '' } }), db);

      await saveRegistration(snapshot({ mode: 'edit', personal: { mobileNumber: '' } }), db);

      expect(valueOf(patientAttributeTypes.ATTR_PHONE_NUMBER)).toBeUndefined();
    });

    it('writes no profile image timestamp when no photo was taken', async () => {
      await saveRegistration(snapshot({ personal: { photoPath: null }, photo: null }), db);

      // The legacy wrote it on every save, photo or not. Here it exists only
      // with a photo (Arpan, 2026-12-07).
      expect(valueOf(patientAttributeTypes.ATTR_PROFILE_IMAGE_TIMESTAMP)).toBeUndefined();
    });

    it('mints a registration number from the address initials', async () => {
      await saveRegistration(snapshot(), db);

      // country[0:2]/state[0:2]/cityVillage[0:2]/<random>, ported verbatim.
      expect(valueOf(patientAttributeTypes.ATTR_REGISTRATION_NUMBER)).toMatch(
        /^In\/Ma\/Pu\/\d+$/,
      );
    });

    it('carries the moment the registration started', async () => {
      await saveRegistration(snapshot(), db);

      expect(valueOf(patientAttributeTypes.ATTR_REGISTRATION_START)).toBe(STARTED_AT);
    });

    it('does not re-mint the registration number or the start time on an edit', async () => {
      await saveRegistration(snapshot(), db);
      const number = valueOf(patientAttributeTypes.ATTR_REGISTRATION_NUMBER);
      const started = valueOf(patientAttributeTypes.ATTR_REGISTRATION_START);

      await saveRegistration(snapshot({ mode: 'edit' }), db);

      // Both are create-only in the legacy, so the number stays stable for
      // the life of the patient rather than changing on every edit.
      const ofType = (typeUuid: string) =>
        attributes().filter((a) => a.person_attribute_type_uuid === typeUuid);
      expect(ofType(patientAttributeTypes.ATTR_REGISTRATION_NUMBER)).toEqual([
        expect.objectContaining({ value: number }),
      ]);
      expect(ofType(patientAttributeTypes.ATTR_REGISTRATION_START)).toEqual([
        expect.objectContaining({ value: started }),
      ]);
    });

    it('writes every attribute needing send', async () => {
      await saveRegistration(snapshot(), db);

      expect(attributes().every((a) => a.sync === SYNC_DIRTY)).toBe(true);
    });
  });

  describe('the profile image', () => {
    it('records the path the photo service already wrote', async () => {
      await saveRegistration(snapshot(), db);

      const image = db
        .select()
        .from(imageRecords)
        .where(eq(imageRecords.patientuuid, PATIENT_UUID))
        .get();

      expect(image).toMatchObject({
        image_path: `file:///document/patient-photos/${PATIENT_UUID}.jpg`,
        image_type: 'PP',
        sync: SYNC_DIRTY,
      });
    });

    it('writes no image row when no photo was taken', async () => {
      await saveRegistration(snapshot({ personal: { photoPath: null }, photo: null }), db);

      const images = db
        .select()
        .from(imageRecords)
        .where(eq(imageRecords.patientuuid, PATIENT_UUID))
        .all();

      expect(images).toHaveLength(0);
    });

    it('still puts the path on the patient row itself', async () => {
      await saveRegistration(snapshot(), db);

      // Both, deliberately: updatePatientPhoto does not mark the row dirty,
      // so the column rides along with the create instead.
      expect(row()?.patient_photo).toBe(`file:///document/patient-photos/${PATIENT_UUID}.jpg`);
    });

    it('writes the timestamp attribute and the image record with the same time', async () => {
      await saveRegistration(snapshot(), db);

      // The legacy compares the two by string equality to decide whether to
      // re-download the photo, so they must be one clock read, not two.
      expect(valueOf(patientAttributeTypes.ATTR_PROFILE_IMAGE_TIMESTAMP)).toBe(SAVED_AT);
      expect(imageRepo.findProfileImageTimestamp(PATIENT_UUID, db)).toBe(SAVED_AT);
    });

    it('keeps the draft\'s path when the save brings no new photo', async () => {
      // The edit case: the draft still holds a photo saved earlier.
      await saveRegistration(snapshot({ photo: null }), db);

      const images = db
        .select()
        .from(imageRecords)
        .where(eq(imageRecords.patientuuid, PATIENT_UUID))
        .all();

      expect(row()?.patient_photo).toBe(PHOTO_PATH);
      expect(images).toHaveLength(0);
      expect(valueOf(patientAttributeTypes.ATTR_PROFILE_IMAGE_TIMESTAMP)).toBeUndefined();
    });

    describe('on an edit', () => {
      const EDIT_SAVED_AT = '2026-12-09T11:30:00.000+0530';
      const timestampRows = () =>
        attributes().filter(
          (a) => a.person_attribute_type_uuid === patientAttributeTypes.ATTR_PROFILE_IMAGE_TIMESTAMP,
        );

      it('leaves the photo alone when the edit brings none', async () => {
        await saveRegistration(snapshot(), db);

        await saveRegistration(snapshot({ mode: 'edit', photo: null }), db);

        expect(row()?.patient_photo).toBe(PHOTO_PATH);
        expect(imageRepo.findProfileImageTimestamp(PATIENT_UUID, db)).toBe(SAVED_AT);
        expect(timestampRows()).toEqual([expect.objectContaining({ value: SAVED_AT })]);
      });

      it('rewrites the timestamp when the edit brings a new photo', async () => {
        await saveRegistration(snapshot(), db);

        await saveRegistration(
          snapshot({ mode: 'edit', photo: { path: PHOTO_PATH, savedAt: EDIT_SAVED_AT } }),
          db,
        );

        expect(timestampRows()).toEqual([expect.objectContaining({ value: EDIT_SAVED_AT })]);
        expect(imageRepo.findProfileImageTimestamp(PATIENT_UUID, db)).toBe(EDIT_SAVED_AT);
      });
    });
  });

  describe('atomicity', () => {
    it('writes nothing at all when the patient row collides', async () => {
      await saveRegistration(snapshot(), db);
      const before = attributes().length;

      // patientUuid is a fixed primary key, so a second save is a collision,
      // not a second patient — this is what the store's in-flight guard is
      // protecting against.
      await expect(saveRegistration(snapshot(), db)).rejects.toThrow();

      expect(attributes()).toHaveLength(before);
    });
  });
});
