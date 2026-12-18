/**
 * The push body types, in one place.
 *
 * This barrel is load-bearing, not tidiness. Four of these names — `Patient`,
 * `Visit`, `Encounter` and `VisitAttribute` — are ALREADY exported from
 * `src/core/db/schema` as database row types. Not `Obs`: the push type here is
 * `Ob`, so that one does not collide. Java kept the two sets apart with a
 * package; we keep them apart with a namespace import through this file:
 *
 *     import type * as Push from '@/core/sync/models/push';
 *     import type { Patient } from '@/core/db/schema';
 *
 *     const row: Patient = ...;        // the flat database row
 *     const body: Push.Patient = ...;  // the nested OpenMRS shape
 *
 * They are different objects and must never be merged. A row has `first_name`
 * and `address1` as columns; a push body hangs `names[]`, `addresses[]` and
 * `attributes[]` off a person. Importing a bare `Patient` from here is how the
 * two get confused, so import the namespace.
 *
 * Everything re-exported here is a type. There is no runtime code in this
 * folder at all: the push body is built, not parsed, so its field names are
 * already the server's and there is nothing to map.
 */

export * from './encounterDto';
export * from './personDto';
export * from './patientDto';
export * from './pushDto';
export * from './pushResponseDto';
export * from './visitDto';
