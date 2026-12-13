import { and, eq, inArray } from 'drizzle-orm';

import { localIsoTimestamp } from '@/core/utils/datetime';

import { patient, patientAttribute } from '../schema';
import type { Patient, PatientAttribute } from '../schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO, VOIDED_YES } from '../syncFlags';
import type { DbHandle } from '../tx';
import { newUuid } from '../uuid';

/**
 * `tbl_patient` and `tbl_patient_attribute`.
 * Every function is synchronous and takes a required handle last, so it runs alone
 * or joins a caller's transaction — see `tx.ts`. Returns rows, never payload
 * shapes: push/pull field names belong to the sync mapper, not here.
 * The 15 admission values are NOT attributes in this app; see `repositories/obs`.
 */

/** Columns a caller supplies. The repository owns uuid, sync and modified_date. */
export type PatientInput = Omit<typeof patient.$inferInsert, 'uuid' | 'sync' | 'modified_date'>;

/** The edit path cannot set dateCreated — the legacy omits it deliberately. */
export type PatientUpdate = Omit<PatientInput, 'dateCreated'>;

/** A `tbl_patient` row as the pull writer takes it. */
export type PatientRow = typeof patient.$inferInsert;

/** A `tbl_patient_attribute` row as the attribute writers take it. */
export interface PatientAttributeRow {
  uuid: string;
  patientuuid: string;
  person_attribute_type_uuid: string;
  value: string;
}

// ── writes ────────────────────────────────────────────────────────────────

/**
 * Local CREATE. Writes the patient row only — attributes are a separate call,
 * and the parent must exist first. Wrap both in `transact` when atomicity matters.
 */
export function createPatient(uuid: string, input: PatientInput, on: DbHandle): void {
  on.insert(patient)
    .values({
      ...input,
      uuid,
      // Write-side constant of this path. Never read it back from a form.
      gender: 'F',
      modified_date: localIsoTimestamp(),
      sync: SYNC_DIRTY,
    })
    .run();
}

/**
 * Local EDIT. Unlike `createPatient` this forces `dead` to 0, and the type
 * excludes `dateCreated` — a real difference between the legacy create and edit
 * paths, preserved rather than normalised.
 */
export function updatePatient(uuid: string, input: PatientUpdate, on: DbHandle): void {
  on.update(patient)
    .set({ ...input, gender: 'F', dead: '0', modified_date: localIsoTimestamp(), sync: SYNC_DIRTY })
    .where(eq(patient.uuid, uuid))
    .run();
}

/**
 * Pull-path bulk write. Explicit column set on conflict, never a whole-row
 * replace: SQLite REPLACE is DELETE+INSERT, so any column the server omits
 * would silently revert to its DDL default.
 * `modified_date` is stamped when WE write the row, matching the other two
 * pull writers below and 25 of the legacy's 30 writes — with a patchy
 * connection the server's timestamp says nothing about when this device
 * learned of the change. (Arpan, 2026-10-12.)
 */
export function upsertPatients(rows: PatientRow[], on: DbHandle): void {
  for (const row of rows) {
    const values = { ...row, modified_date: localIsoTimestamp(), sync: SYNC_CLEAN };
    on.insert(patient)
      .values(values)
      .onConflictDoUpdate({ target: patient.uuid, set: values })
      .run();
  }
}

/** Local attribute write. Marks rows dirty, so the next push sends them. */
export function upsertPatientAttributes(rows: PatientAttributeRow[], on: DbHandle): void {
  writeAttributes(rows, SYNC_DIRTY, on);
}

/** Pull-path attribute write. Rows arrive already on the server, so clean. */
export function upsertPatientAttributesFromServer(
  rows: PatientAttributeRow[],
  on: DbHandle,
): void {
  writeAttributes(rows, SYNC_CLEAN, on);
}

// The two differ only by the sync flag; collapsing them loses push/no-push.
function writeAttributes(rows: PatientAttributeRow[], sync: boolean, on: DbHandle): void {
  for (const row of rows) {
    const values = { ...row, modified_date: localIsoTimestamp(), sync };
    on.insert(patientAttribute)
      .values(values)
      .onConflictDoUpdate({ target: patientAttribute.uuid, set: values })
      .run();
  }
}

/**
 * Sets one attribute, reusing the existing row's uuid when there is one.
 * The upsert keys on the row uuid, not on (patient, type), so minting a fresh
 * uuid every edit would insert a duplicate instead of replacing.
 */
export function setPatientAttribute(
  patientUuid: string,
  attributeTypeUuid: string,
  value: string,
  on: DbHandle,
): void {
  const existing = on
    .select({ uuid: patientAttribute.uuid })
    .from(patientAttribute)
    .where(
      and(
        eq(patientAttribute.patientuuid, patientUuid),
        eq(patientAttribute.person_attribute_type_uuid, attributeTypeUuid),
      ),
    )
    .get();

  upsertPatientAttributes(
    [
      {
        uuid: existing?.uuid ?? newUuid(),
        patientuuid: patientUuid,
        person_attribute_type_uuid: attributeTypeUuid,
        value,
      },
    ],
    on,
  );
}

/** Applies the server-assigned openmrs_id after a push, and clears the flag. */
export function markPatientSynced(
  uuid: string,
  openmrsId: string | null,
  synced: boolean,
  on: DbHandle,
): void {
  // A reply that carries no id must not wipe the one we already hold.
  const idPatch = openmrsId === null ? {} : { openmrs_id: openmrsId };

  on.update(patient)
    .set({ ...idPatch, sync: synced })
    .where(eq(patient.uuid, uuid))
    .run();
}

/**
 * The push reply says the server holds this row as deleted. Voided only — the
 * dirty flag is left alone, because the server already has the change.
 * `obs.markVoided` is the other direction: a LOCAL void, which flips the flag
 * so the next push sends it. These two must never share a function.
 *
 * The pull carries the same voided row on its next delta and writes it there
 * too. This exists for the seconds in between, after the reply has named the
 * row and before the pull has run.
 */
export function markVoidedFromServer(uuid: string, on: DbHandle): void {
  on.update(patient).set({ voided: VOIDED_YES }).where(eq(patient.uuid, uuid)).run();
}

/** Flags a patient for the next push. The attribute use cases pair with this. */
export function markDirty(uuid: string, on: DbHandle): void {
  on.update(patient).set({ sync: SYNC_DIRTY }).where(eq(patient.uuid, uuid)).run();
}

/**
 * Clears the dirty flag on the attribute rows named, by uuid. Separate from
 * `markPatientSynced`, which touches `tbl_patient` only.
 *
 * NOT what the push cycle uses. The reply names the patient, never the rows
 * inside its person; those are cleared by the PULL, when the server sends them
 * back down and `upsertPatientAttributesFromServer` writes them `SYNC_CLEAN`.
 * Between the push and the pull they stay dirty, and if the pull fails they go
 * again next cycle.
 */
export function markAttributesSynced(uuids: string[], on: DbHandle): void {
  if (uuids.length === 0) return;

  on.update(patientAttribute)
    .set({ sync: SYNC_CLEAN })
    .where(inArray(patientAttribute.uuid, uuids))
    .run();
}

/**
 * Stores a filesystem path, not image data. Deliberately does NOT mark the row
 * dirty — legacy behaviour, so a photo change alone is never pushed.
 */
export function updatePatientPhoto(uuid: string, photoPath: string, on: DbHandle): void {
  on.update(patient).set({ patient_photo: photoPath }).where(eq(patient.uuid, uuid)).run();
}

// ── reads ─────────────────────────────────────────────────────────────────

/**
 * The whole row, by uuid. The narrow getters below stay as they are: they
 * exist so a caller after two columns does not read twenty-eight.
 *
 * Voided rows are filtered, so a deleted patient reads as absent rather than
 * as a row with data still in it. A miss returns null and never throws -
 * there is nothing useful a caller can do with a thrown "no such patient".
 */
export function findByUuid(uuid: string, on: DbHandle): Patient | null {
  return (
    on
      .select()
      .from(patient)
      .where(and(eq(patient.uuid, uuid), eq(patient.voided, VOIDED_NO)))
      .get() ?? null
  );
}

/** Every attribute row, voided ones included — the push sends those too. */
export function listAttributes(patientUuid: string, on: DbHandle): PatientAttribute[] {
  return on
    .select()
    .from(patientAttribute)
    .where(eq(patientAttribute.patientuuid, patientUuid))
    .all();
}

/**
 * Identity fields for a patient header. Bed number is NOT here — this app
 * records it as an obs under the Admission encounter, so read it from there.
 */
export function getPatientHeader(
  patientUuid: string,
  on: DbHandle,
): Pick<Patient, 'openmrs_id' | 'first_name' | 'middle_name' | 'last_name'> | null {
  return (
    on
      .select({
        openmrs_id: patient.openmrs_id,
        first_name: patient.first_name,
        middle_name: patient.middle_name,
        last_name: patient.last_name,
      })
      .from(patient)
      .where(eq(patient.uuid, patientUuid))
      .get() ?? null
  );
}

/**
 * Rows the server has not seen. The legacy predicate had to match four string
 * spellings and still missed NULL; `sync` is a non-null boolean since D2, so
 * this is now exact.
 */
export function listDirtyPatients(on: DbHandle): Patient[] {
  return on.select().from(patient).where(eq(patient.sync, SYNC_DIRTY)).all();
}

/** Attribute rows the server has not seen, across all patients. */
export function listDirtyAttributes(on: DbHandle): PatientAttribute[] {
  return on.select().from(patientAttribute).where(eq(patientAttribute.sync, SYNC_DIRTY)).all();
}

export function getOpenmrsId(uuid: string, on: DbHandle): string | null {
  const row = on
    .select({ openmrs_id: patient.openmrs_id })
    .from(patient)
    .where(eq(patient.uuid, uuid))
    .get();

  return row?.openmrs_id ?? null;
}

/**
 * The three name parts, unformatted. Two different display formats exist —
 * one keeps the middle name, one drops it — so formatting stays above the
 * repository where the difference is visible.
 */
export function getPatientName(
  uuid: string,
  on: DbHandle,
): Pick<Patient, 'first_name' | 'middle_name' | 'last_name'> | null {
  return (
    on
      .select({
        first_name: patient.first_name,
        middle_name: patient.middle_name,
        last_name: patient.last_name,
      })
      .from(patient)
      .where(eq(patient.uuid, uuid))
      .get() ?? null
  );
}

/** `yyyy-MM-dd` from the pull and from the screen; '' or NULL when there is none. */
export function getDateOfBirth(uuid: string, on: DbHandle): string | null {
  const row = on
    .select({ date_of_birth: patient.date_of_birth })
    .from(patient)
    .where(eq(patient.uuid, uuid))
    .get();

  return row?.date_of_birth ?? null;
}
