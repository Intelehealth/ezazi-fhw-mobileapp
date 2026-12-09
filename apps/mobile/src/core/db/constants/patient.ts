/**
 * Patient-attribute type uuids — beside `visit.ts` and `provider.ts`, which
 * hold the same thing for their own attribute families.
 *
 * These five are the only patient attributes this app writes. Every other type
 * the server sends — Parity, Gravida, LMP, EDD, Admission_Date, Bed Number and
 * the rest — is an obs under an Admission encounter here, not an attribute.
 * `DB_CONVENTIONS.md` §3.
 *
 * They were NAMES until 2026-12-03, resolved at write time by
 * `patientRepo.getAttributeTypeUuid(name)` against `tbl_patient_attribute_master`,
 * which the pull filled from `patientAttributeTypeListMaster`. That table served
 * exactly one lookup and is being removed. The uuids are fixed, the legacy
 * already hardcodes three of them (`UuidDictionary.java:56` and `:160`,
 * `PatientsDAO.java:319`), and a lookup that returns null on a misspelt name is
 * worse than a constant that fails to compile.
 *
 * Names were also not unique across the two apps: the legacy calls
 * `10720d1a-…` "Household ID" at `PatientsDAO.java:239`, while this server's
 * master list calls the same uuid "AlternateNo". Matching on the uuid ends that.
 *
 * Measured from a pull captured against the test server on 2026-12-02.
 */

/** The alternate mobile number. Not a column on `tbl_patient`. */
export const ATTR_ALTERNATE_NUMBER = '10720d1a-1471-431b-be28-285d64767093';

/**
 * The patient's mobile number: "Telephone Number" on the server, the legacy's
 * `ATTRIBUTE_PHONE_NUMBER`. An attribute, not `tbl_patient.phone_number`
 * (Arpan, 2026-12-09).
 */
export const ATTR_PHONE_NUMBER = '14d4f066-15f5-102d-96e4-000c29c2a5d7';

/**
 * Written only when a save brings a new photo, with the same time string as the
 * image record's `obs_time_date`. No photo, no row.
 */
export const ATTR_PROFILE_IMAGE_TIMESTAMP = '9b4b0eee-bffc-4078-9313-2ad22f9f947e';

/**
 * The client-minted registration number. Carried as-is (Arpan, 2026-11-25),
 * random generator and all: the server receives this attribute today, and
 * something outside these two apps may read it even though neither does.
 */
export const ATTR_REGISTRATION_NUMBER = 'd37dee12-e575-42bd-995e-0a62759643b8';

/** When the registration form was opened, not when it was saved. */
export const ATTR_REGISTRATION_START = 'd2050806-33b5-47ee-b72e-ff9230222ea6';
