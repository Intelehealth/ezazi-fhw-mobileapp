import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `patientlist` — one row of the pull's patient list.
 *
 * `PatientDTO` is our names; `PATIENT_KEYS` is the server's. The server's
 * spellings are measured, not guessed — from the legacy `PatientDTO` in
 * `syncModule` and from a pull captured against the test server on 2026-12-02.
 * They disagree with each other on purpose: `openmrs_id` has an underscore,
 * `dateofbirth` does not, `dateCreated` is already camelCase. Do not regularise
 * one. A wrong key compiles perfectly and then reads `undefined` on a device
 * months later.
 *
 * These are not our column names either — `tbl_patient` spells the same fields
 * `first_name`, `city_village`, `date_of_birth`. That second hop belongs to the
 * row mapper, not here.
 *
 * The server also sends `syncd` on every row. It is deliberately absent:
 * pulled rows are written clean by construction, so nothing reads it, and
 * `renameKeys` drops whatever `PATIENT_KEYS` does not name. Do not add it back
 * after comparing this file to a payload.
 */
export interface PatientDTO {
  uuid: string;
  openmrsId?: string | null;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  dateOfBirth?: string | null;
  phoneNumber?: string | null;
  address1?: string | null;
  address2?: string | null;
  cityVillage?: string | null;
  stateProvince?: string | null;
  postalCode?: string | null;
  country?: string | null;
  educationStatus?: string | null;
  economicStatus?: string | null;
  gender?: string | null;
  dateCreated?: string | null;
  creatorUuid?: string | null;
  dead?: number | null;
  voided: number;
}

/** Our field on the left, the server's key on the right. */
const PATIENT_KEYS: KeyMap<PatientDTO> = {
  uuid: 'uuid',
  openmrsId: 'openmrs_id',
  firstName: 'firstname',
  middleName: 'middlename',
  lastName: 'lastname',
  dateOfBirth: 'dateofbirth',
  phoneNumber: 'phonenumber',
  address1: 'address1',
  address2: 'address2',
  cityVillage: 'cityvillage',
  stateProvince: 'stateprovince',
  postalCode: 'postalcode',
  country: 'country',
  educationStatus: 'education',
  economicStatus: 'economic',
  gender: 'gender',
  dateCreated: 'dateCreated',
  creatorUuid: 'creatoruuid',
  dead: 'dead',
  voided: 'voided',
};

/** Reads one `patientlist` row into a `PatientDTO`. */
export const toPatientDTO = (row: Record<string, unknown>): PatientDTO =>
  renameKeys(row, PATIENT_KEYS);
