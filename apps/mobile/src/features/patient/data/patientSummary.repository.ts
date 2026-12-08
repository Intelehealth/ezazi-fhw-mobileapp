import dayjs from 'dayjs';

import { patientAttributeTypes } from '@/core/db/constants';
import { imageRepo, patientRepo } from '@/core/db/repositories';
import type { ImageRecord, Patient, PatientAttribute } from '@/core/db/schema';
import { VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { i18n } from '@/core/i18n';

import { decodeCityVillage } from '../domain/addressMaster';
import type { AddressDraft, PersonalDraft } from '../stores/registrationDraft.store';

/**
 * The read seam for a registered patient, and the mirror of
 * `registration.repository.ts`. That file decides which column each form
 * field becomes; this one decides which line each column becomes. "Which
 * column is which value" lives in those two files and nowhere else.
 *
 * It returns DISPLAY strings, already formatted and already translated. The
 * screen renders what it is handed and branches on nothing.
 *
 * `openmrs_id` is deliberately absent. It is the one value that changes while
 * the screen is up, so the screen reads it live instead - putting it here too
 * would give one value two sources, and the stale one would win first paint.
 */

/** The twelve lines the detail screen shows, plus the photo. */
export interface RegisteredPatientSummary {
  name: string;
  photoPath: string | null;
  /**
   * Changes whenever the photo does: the image record's obs_time_date, or null
   * with no record. Display data — a cache key for the picture, nothing more. A
   * retake on an edit keeps the same path, and Image will not reload a uri it has
   * already shown.
   */
  photoVersion: string | null;
  gender: string;
  dateOfBirth: string;
  age: string;
  mobileNumber: string;
  alternateMobileNumber: string;
  country: string;
  state: string;
  district: string;
  village: string;
  postalCode: string;
  fullAddress: string;
}

/**
 * "10 Jan 1999". The column's format is NOT uniform - the pull writes
 * `yyyy-MM-dd`, older rows may not - so anything dayjs cannot read comes back
 * exactly as it was stored rather than as "Invalid Date".
 */
function displayDate(stored: string): string {
  const parsed = dayjs(stored);
  return parsed.isValid() ? parsed.format('DD MMM YYYY') : stored;
}

/**
 * Whole years between the stored date of birth and today. Age is derived on
 * every read and stored nowhere, so a row that will not parse has no age at
 * all - '' rather than a guess.
 */
function ageFrom(stored: string): string {
  const parsed = dayjs(stored);
  return parsed.isValid() ? String(dayjs().diff(parsed, 'year')) : '';
}

/**
 * The stored letter becomes a word. NEVER print the letter: the column is
 * always 'F' on this path (`createPatient` hardcodes it), but a pulled row can
 * carry anything, and an unknown value is shown as it stands rather than as a
 * wrong word.
 */
function genderWord(stored: string): string {
  if (stored === 'F') return i18n.t('patient.personal.genderValue');
  if (stored === 'M') return i18n.t('patient.personal.genderValueMale');
  return stored;
}

/** Non-empty parts, trimmed, in the order given. */
function joinParts(parts: (string | null)[], separator: string): string {
  return parts
    .map((part) => (part ?? '').trim())
    .filter((part) => part !== '')
    .join(separator);
}

/**
 * The value of the patient's live attribute of this type, or null. The FIRST
 * live row — the same one the screens have always shown. Voided rows are skipped
 * here rather than in the repository, which hands back every row because the
 * push needs the voided ones too.
 */
function liveAttributeValue(attributes: PatientAttribute[], typeUuid: string): string | null {
  const live = attributes.find(
    (attribute) =>
      attribute.person_attribute_type_uuid === typeUuid && attribute.voided === VOIDED_NO,
  );
  return live?.value ?? null;
}

/**
 * Where the patient's photo is: the column first, trimmed, with '' counting as
 * missing; then the image record; else null. A pulled patient's photo can live
 * only in the image record — the pull writes no patient_photo.
 */
function storedPhotoPath(row: Patient, image: ImageRecord | null): string | null {
  const column = (row.patient_photo ?? '').trim();
  return column !== '' ? column : (image?.image_path ?? null);
}

/**
 * Every line of the screen, from rows already read. Reads no database — the
 * live hook feeds it rows from three live queries, and loadRegisteredPatient
 * feeds it rows from one transaction, and both get the same answer for the
 * same rows. Age is the only thing that is not a pure function of the rows: it
 * is derived from today, on every call.
 *
 * Every missing value coalesces to '' and never to null: the columns are all
 * nullable and `SummaryField` takes a `string`, so the branch happens here
 * once instead of twelve times on the screen. A blank line under a label is
 * correct - it matches the write path, which stores null for what was left
 * empty.
 */
export function toRegisteredPatientSummary(
  row: Patient,
  attributes: PatientAttribute[],
  image: ImageRecord | null,
): RegisteredPatientSummary {
  const dateOfBirth = row.date_of_birth ?? '';

  // There is no district column: the pair is encoded into one, and this is
  // the only place that unpicks it.
  const { district, village } = decodeCityVillage(row.city_village ?? '');

  // An attribute row, not a column, and only written when it was filled in.
  const alternate = liveAttributeValue(attributes, patientAttributeTypes.ATTR_ALTERNATE_NUMBER);

  // The path is written to both places and only one of them is guaranteed by
  // a test, so the column leads and the image record backs it up.
  const photoPath = storedPhotoPath(row, image);

  return {
    name: joinParts([row.first_name, row.middle_name, row.last_name], ' '),
    photoPath,
    photoVersion: image?.obs_time_date ?? null,
    gender: genderWord(row.gender ?? ''),
    dateOfBirth: displayDate(dateOfBirth),
    age: ageFrom(dateOfBirth),
    mobileNumber: row.phone_number ?? '',
    alternateMobileNumber: alternate ?? '',
    country: row.country ?? '',
    state: row.state_province ?? '',
    district,
    village,
    postalCode: row.postal_code ?? '',
    fullAddress: joinParts(
      [row.address1, row.address2, village, district, row.state_province, row.postal_code],
      ', ',
    ),
  };
}

/**
 * Every line of the screen, or null when there is no such patient.
 *
 * KEEP IT, even when no screen calls it. Its tests save a patient through the
 * real write path and read it back through here, and that is what pins
 * toRegisteredPatientSummary against the database. The live hook cannot come
 * through here: it reads three tables live, not in one transaction.
 *
 * `on` exists ONLY so tests can pass a handle, exactly as `saveRegistration`
 * does. Without it `transact` falls through to `getDb()`, which opens
 * expo-sqlite and cannot load under Node. Nesting a transaction is a
 * SAVEPOINT, so passing a caller's handle composes rather than conflicts.
 */
export function loadRegisteredPatient(
  patientUuid: string,
  on?: DbHandle,
): RegisteredPatientSummary | null {
  return transact((tx) => {
    const row = patientRepo.findByUuid(patientUuid, tx);
    if (row === null) return null;
    return toRegisteredPatientSummary(
      row,
      patientRepo.listAttributes(patientUuid, tx),
      imageRepo.findProfileImage(patientUuid, tx),
    );
  }, on);
}

/**
 * The saved patient in the shape the two registration forms take, or null when
 * there is no such patient. Reads the row, not loadRegisteredPatient's output —
 * that is display text and cannot be turned back (names joined, dates formatted,
 * address lines folded into one).
 */
export function loadRegistrationDraft(
  patientUuid: string,
  on?: DbHandle,
): { personal: PersonalDraft; address: AddressDraft } | null {
  return transact((tx) => {
    const row = patientRepo.findByUuid(patientUuid, tx);
    if (row === null) return null;
    const attributes = patientRepo.listAttributes(patientUuid, tx);
    const image = imageRepo.findProfileImage(patientUuid, tx);

    // The column is not uniform, and the date picker needs yyyy-MM-dd.
    const stored = dayjs(row.date_of_birth ?? '');
    const dateOfBirth = stored.isValid() ? stored.format('YYYY-MM-DD') : '';

    const { district, village } = decodeCityVillage(row.city_village ?? '');

    return {
      personal: {
        firstName: row.first_name ?? '',
        middleName: row.middle_name ?? '',
        lastName: row.last_name ?? '',
        dateOfBirth,
        age: ageFrom(dateOfBirth), // '' when the date did not parse
        mobileNumber: row.phone_number ?? '',
        alternateMobileNumber:
          liveAttributeValue(attributes, patientAttributeTypes.ATTR_ALTERNATE_NUMBER) ?? '',
        photoPath: storedPhotoPath(row, image),
      },
      address: {
        state: row.state_province ?? '',
        district,
        village,
        addressLine1: row.address1 ?? '',
        addressLine2: row.address2 ?? '',
        postalCode: row.postal_code ?? '',
      },
    };
  }, on);
}
