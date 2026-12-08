import { clientConfig } from '@/core/config/clients';
import { patientAttributeTypes } from '@/core/db/constants';
import type { PatientInput } from '@/core/db/repositories/patient';
import type { DbHandle } from '@/core/db/tx';
import { useAuthStore } from '@/core/session/auth.store';
import { patientWrites } from '@/core/useCases';
import type {
  AttributeInput,
  CreatePatientInput,
  UpdatePatientInput,
} from '@/core/useCases/patientWrites';
import { localIsoTimestamp } from '@/core/utils/datetime';

import { encodeCityVillage } from '../domain/addressMaster';
import type {
  AddressDraft,
  PersonalDraft,
  RegistrationMode,
} from '../stores/registrationDraft.store';

/**
 * The write seam for patient registration — the one place that decides which
 * column each field becomes.
 *
 * WHY THE TYPES COME FROM THE STORE, with `import type`. The draft store is
 * the one definition of what a registration IS, and the store is also this
 * file's only caller — a screen importing `features/*\/data` fails
 * `npm run lint`, so the chain is screen -> store -> repository. A value import
 * back to the store would be a cycle; `import type` is erased at compile time,
 * so nothing circular is emitted.
 */

/**
 * The draft as it stood when Save was tapped, with the nulls already resolved.
 *
 * `personal` and `address` are non-null here where they are nullable in the
 * store: the store checks both before it calls, so this file never has to ask
 * "was step 1 actually filled in". `patientUuid` is non-null for the same
 * reason — it is minted on entry to the flow, and the photo on disk is already
 * named after it. `startedAt` stays nullable: it is only ever WRITTEN on the
 * create path, so a null on an edit is not a missing value.
 */
export interface RegistrationSnapshot {
  mode: RegistrationMode;
  patientUuid: string;
  startedAt: string | null;
  personal: PersonalDraft;
  address: AddressDraft;
  /**
   * The photo this save brings in, or null. ONE time, read once by the store,
   * written to both the profile-image attribute and the image record — the
   * legacy compares the two by string equality to decide whether to re-download
   * the photo.
   */
  photo: CreatePatientInput['photo'];
}

/** The legacy's registration-number parts: the first two characters, or ''. */
function firstTwo(value: string): string {
  return value.trim().slice(0, 2);
}

/**
 * `country[0:2]/state[0:2]/cityVillage[0:2]/<random>`, ported as-is.
 *
 * Carried verbatim on Arpan's call (2026-11-25) including the random number:
 * the server receives this attribute today, so changing its shape changes what
 * something outside these two apps may be reading. It has no uniqueness check
 * in the legacy either — `openmrs_id`, which the server mints, is the real
 * identifier.
 */
function registrationNumber(country: string, state: string, cityVillage: string): string {
  const random = Math.floor(Math.random() * (99999999 - 100 + 1)) + 100;
  return `${firstTwo(country)}/${firstTwo(state)}/${firstTwo(cityVillage)}/${String(random)}`;
}

/**
 * Which of the four attributes this save writes.
 *
 * Two are create-only, exactly as the legacy has it: the registration number
 * is not re-minted on an edit, so it stays stable for the life of the patient,
 * and the start time belongs to the registration that created the row. The
 * other two are written on both paths when there is something to write: the
 * alternate number when it is filled in (on an edit, always), the
 * profile-image timestamp when the save brings a new photo.
 *
 * `AlternateNo` is SKIPPED when the field was left blank rather than written
 * empty — an empty attribute row is a row that resolves to nothing on
 * read-back and ships an empty value on push. On an edit it is always sent,
 * empty when cleared, so clearing it overwrites the stored value; the update
 * writes nothing when there was no value to clear.
 */
function attributesFor(
  snapshot: RegistrationSnapshot,
  country: string,
  cityVillage: string,
): AttributeInput[] {
  const attributes: AttributeInput[] = [];
  const { personal, address, mode, startedAt } = snapshot;

  const alternate =
    personal.alternateMobileNumber.trim() === '' ? '' : personal.alternateMobileNumber;
  if (mode === 'edit' || alternate !== '') {
    attributes.push({ typeUuid: patientAttributeTypes.ATTR_ALTERNATE_NUMBER, value: alternate });
  }

  // Only when this save brings a new photo (Arpan, 2026-12-07): no photo, no
  // row; a new photo writes it; a replaced photo rewrites it. The value is the
  // time of the save that brought the photo in, the same string the image
  // record gets. The legacy wrote the save time on every save, photo or not.
  if (snapshot.photo !== null) {
    attributes.push({
      typeUuid: patientAttributeTypes.ATTR_PROFILE_IMAGE_TIMESTAMP,
      value: snapshot.photo.savedAt,
    });
  }

  if (mode === 'create') {
    attributes.push({
      typeUuid: patientAttributeTypes.ATTR_REGISTRATION_NUMBER,
      value: registrationNumber(country, address.state, cityVillage),
    });

    if (startedAt !== null) {
      attributes.push({
        typeUuid: patientAttributeTypes.ATTR_REGISTRATION_START,
        value: startedAt,
      });
    }
  }

  return attributes;
}

/**
 * Writes the patient row, its attributes and its profile-image record, and
 * resolves when they exist.
 *
 * REJECTS rather than returning a result. The store turns a rejection into its
 * own `{ ok: false }` union so the screen never has to catch — see
 * `submitRegistration`. A failed `transact()` propagates from here unchanged.
 *
 * `async`, so the failure arrives as a rejected promise rather than a
 * synchronous throw. The two are not the same thing at a call site that does
 * not `await` inside its `try`, and the store's contract depends on it.
 *
 * `on` is for tests: without it `transact` falls through to `getDb()`, which
 * opens expo-sqlite and cannot load under Node. The store calls this with one
 * argument, so the parameter is additive.
 */
export async function saveRegistration(
  snapshot: RegistrationSnapshot,
  on?: DbHandle,
): Promise<void> {
  const { personal, address, patientUuid } = snapshot;

  // Never from a widget. The country field on the address screen is inert and
  // renders this same value — the legacy kept a translated string on screen
  // and an untranslated one in the column, and they could drift.
  const country = clientConfig.countryName;

  // The one encoding: there is no district column, so a state WITH districts
  // stores "District:Village" and anything else stores the bare village.
  const cityVillage = encodeCityVillage(address.state, address.district, address.village);

  // The columns the forms own. The create path adds its own columns to this; the
  // edit path writes this and nothing else — see UpdatePatientInput.patient.
  const formColumns: UpdatePatientInput['patient'] = {
    first_name: personal.firstName.trim(),
    middle_name: personal.middleName.trim(),
    last_name: personal.lastName.trim(),
    // '' only ever comes from loadRegistrationDraft, for a stored date that will
    // not parse — the form requires one, so a create never has ''. Leave the
    // column alone rather than wipe it: an address-only edit never shows this
    // field (undefined is skipped).
    date_of_birth: personal.dateOfBirth === '' ? undefined : personal.dateOfBirth,
    phone_number: personal.mobileNumber,
    address1: address.addressLine1.trim(),
    address2: address.addressLine2.trim(),
    city_village: cityVillage,
    state_province: address.state,
    postal_code: address.postalCode,
    country,
    patient_photo: snapshot.photo?.path ?? personal.photoPath,
  };

  const patient: PatientInput = {
    ...formColumns,
    openmrs_id: null,
    // gender is NOT passed: createPatient hardcodes 'F' as a write-side
    // constant of this path, with a test pinning it.
    sdw: null,
    creatoruuid: useAuthStore.getState().userUuid,
    occupation: null,
    economic_status: null,
    education_status: null,
    caste: null,
    dead: '0',
    // Local, matching modified_date, which createPatient stamps itself. The
    // legacy used UTC here; two timestamps in one row disagreeing is worse
    // than matching the legacy on a column nothing reads back as a clock.
    dateCreated: localIsoTimestamp(),
  };

  const attributes = attributesFor(snapshot, country, cityVillage);

  if (snapshot.mode === 'edit') {
    // formColumns, never `patient`. Spreading the create object
    // would wipe openmrs_id, creatoruuid, dateCreated and the pulled columns.
    patientWrites.updatePatientWithAttributes(
      { patientUuid, patient: formColumns, attributes, photo: snapshot.photo },
      on,
    );
  } else {
    patientWrites.createPatientWithAttributes(
      { patientUuid, patient, attributes, photo: snapshot.photo },
      on,
    );
  }
}
