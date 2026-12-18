/**
 * OpenMRS uuids, ported verbatim from the legacy app's `UuidDictionary.java`.
 * ONE FILE PER ENTITY, mirroring `schema/` and `repositories/`, and the single
 * source for every uuid this app writes or matches.
 *
 * `encounter.ts` also carries the NAME of every encounter type. It replaced
 * `tbl_uuid_dictionary`, which held that mapping in the database and was
 * dropped on 2026-10-12 — see ROADMAP D17. `patient.ts` went the same way on
 * 2026-12-03: it held the four patient-attribute type NAMES, resolved at write
 * time against `tbl_patient_attribute_master`, and now holds their uuids while
 * that table is removed. The note that used to sit here — that the server
 * sends the whole master list on every pull — was wrong twice over: a captured
 * pull shows the list arrives on the initial sync only.
 *
 * `literals.ts` is the one remaining exception to the uuid rule. It holds
 * column values that are not uuids, such as provider roles and ward names, so
 * it is excluded from the uuid sweep in `__tests__/constants.test.ts` and has
 * its own guard there instead. `patient.ts` is no longer an exception and
 * belongs in the sweep.
 */

export * as obsConcepts from './obs';
export * as encounterTypes from './encounter';
export * as visitAttributes from './visit';
export * as providerAttributes from './provider';
export * as dbLiterals from './literals';
export * as patientAttributeTypes from './patient';
