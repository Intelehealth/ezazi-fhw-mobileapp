import { and, eq, inArray } from 'drizzle-orm';

import { VISIT_READ_STATUS_VALUE } from '../constants/literals';
import {
  PULLED_VISIT_ATTRIBUTE_TYPES,
  VISIT_HOLDER,
  VISIT_READ_STATUS,
} from '../constants/visit';
import { visitAttribute } from '../schema';
import type { VisitAttribute } from '../schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO } from '../syncFlags';
import type { DbHandle } from '../tx';
import { newUuid } from '../uuid';

/**
 * `tbl_visit_attribute`. Identity is the (visit, type) PAIR, not the row uuid —
 * the table has no unique index on it, so every value write here resolves the
 * pair explicitly. Synchronous, `on` last; see `tx.ts`.
 * The legacy carried a commented-out push call inside its update; pushing is
 * the sync seam's job. Repositories only flip the dirty flag.
 */

/** One row of the pull's visit-attribute list. */
export type VisitAttributeRow = {
  uuid: string;
  visit_uuid: string;
  visit_attribute_type_uuid: string;
  value: string | null;
  voided?: number;
};

/** What a pull batch did. `skipped` names the types the whitelist rejected. */
export interface PullResult {
  skipped: string[];
}

const forPair = (visitUuid: string, typeUuid: string) =>
  and(
    eq(visitAttribute.visit_uuid, visitUuid),
    eq(visitAttribute.visit_attribute_type_uuid, typeUuid),
  );

function findUuidsForPair(visitUuid: string, typeUuid: string, on: DbHandle): string[] {
  return on
    .select({ uuid: visitAttribute.uuid })
    .from(visitAttribute)
    .where(forPair(visitUuid, typeUuid))
    .all()
    .map((r) => r.uuid);
}

/**
 * Update the pair if it exists, insert it if not, and return the row uuid.
 * A SELECT decides which, because `DbHandle` leaves the driver's run result
 * opaque and no affected-row count is available — see `visit.closeVisit`.
 * The update deliberately hits EVERY row for the pair: without a unique index
 * duplicates are possible, and leaving one stale is worse than touching both.
 */
function writePair(
  visitUuid: string,
  typeUuid: string,
  value: string,
  sync: boolean,
  on: DbHandle,
): string {
  const existing = findUuidsForPair(visitUuid, typeUuid, on);

  if (existing.length > 0) {
    on.update(visitAttribute)
      .set({ value, voided: VOIDED_NO, sync })
      .where(forPair(visitUuid, typeUuid))
      .run();
    return existing[0];
  }

  const uuid = newUuid();
  on.insert(visitAttribute)
    .values({
      uuid,
      visit_uuid: visitUuid,
      visit_attribute_type_uuid: typeUuid,
      value,
      voided: VOIDED_NO,
      sync,
    })
    .run();

  return uuid;
}

// ── writes ────────────────────────────────────────────────────────────────

/**
 * Pull-path bulk write, matching on (visit, type) rather than the row uuid.
 * The server's uuid is NOT written over an existing local row — the legacy's
 * choice, kept because the alternative is a duplicate row per pair. It does
 * mean a local uuid can diverge from the server's, and the push sends the
 * local one, as the legacy does (`VisitsDAO.java:302-303`).
 *
 * The whitelist gates INSERTS ONLY. A pair we already hold takes whatever the
 * server sends, so an attribute cannot freeze at a stale local value because
 * its type is not one we read — `VisitAttributeListDAO.java:73-97` filters on
 * the insert branch alone and this matches it. Skipped inserts are reported.
 */
export function upsertManyFromPull(rows: VisitAttributeRow[], on: DbHandle): PullResult {
  // Case is ignored, as the legacy's equalsIgnoreCase did (VisitAttributeListDAO.java:115-119).
  const allowed = new Set<string>(PULLED_VISIT_ATTRIBUTE_TYPES.map((type) => type.toLowerCase()));
  const result: PullResult = { skipped: [] };

  for (const row of rows) {
    const existing = findUuidsForPair(row.visit_uuid, row.visit_attribute_type_uuid, on);

    if (existing.length > 0) {
      on.update(visitAttribute)
        .set({ value: row.value, voided: row.voided, sync: SYNC_CLEAN })
        .where(forPair(row.visit_uuid, row.visit_attribute_type_uuid))
        .run();
    } else {
      // Only a pair we do not hold is gated. A type we never read is not
      // worth a new row; an existing one is already costing us the row.
      if (!allowed.has(row.visit_attribute_type_uuid.toLowerCase())) {
        result.skipped.push(row.visit_attribute_type_uuid);
        continue;
      }

      on.insert(visitAttribute)
        .values({ ...row, sync: SYNC_CLEAN })
        .onConflictDoUpdate({
          target: visitAttribute.uuid,
          set: { ...row, sync: SYNC_CLEAN },
        })
        .run();
    }
  }

  return result;
}

/**
 * Local create, dirty. Parameter order is (visit, TYPE, value) — the legacy
 * took (visit, value, type), and getting it backwards writes four admission
 * attributes under the wrong types, which hides the patient from the Active
 * Patients list while leaving her visit open.
 */
export function insertLocal(
  visitUuid: string,
  typeUuid: string,
  value: string,
  on: DbHandle,
): string {
  const uuid = newUuid();
  on.insert(visitAttribute)
    .values({
      uuid,
      visit_uuid: visitUuid,
      visit_attribute_type_uuid: typeUuid,
      value,
      voided: VOIDED_NO,
      sync: SYNC_DIRTY,
    })
    .run();

  return uuid;
}

/**
 * The shape every local write should take: update the pair, or create it.
 * Skips the write when the value already matches, so a no-op cannot flip the
 * dirty flag. The legacy upsert always writes, and its VISIT_RISK callers do not
 * check first; only its DECISION_PENDING update callers check.
 */
export function upsertLocal(
  visitUuid: string,
  typeUuid: string,
  value: string,
  on: DbHandle,
): string | null {
  const existing = findValue(visitUuid, typeUuid, on);
  if (existing === value) return null;

  return writePair(visitUuid, typeUuid, value, SYNC_DIRTY, on);
}

/**
 * Android `VisitAttributeListDAO.upsertVisitAttribute` (313-353): always writes the pair, even when the value is
 * unchanged, and marks it for sync (sync "0"). Used where Android must be matched byte for byte, such as VISIT_RISK
 * after every save (decided 2026-12-15). Returns the row uuid.
 */
export function upsertAlways(visitUuid: string, typeUuid: string, value: string, on: DbHandle): string {
  return writePair(visitUuid, typeUuid, value, SYNC_DIRTY, on);
}

/**
 * Update-only. Returns false when the pair has no row, which the legacy could
 * not distinguish from a swallowed SQL error.
 */
export function updateValue(
  visitUuid: string,
  typeUuid: string,
  value: string,
  on: DbHandle,
): boolean {
  if (findUuidsForPair(visitUuid, typeUuid, on).length === 0) return false;

  on.update(visitAttribute)
    .set({ value, voided: VOIDED_NO, sync: SYNC_DIRTY })
    .where(forPair(visitUuid, typeUuid))
    .run();

  return true;
}

/** Hands the visit to another provider. Ownership is this attribute, not `tbl_visit.creator`. */
export function assignHolder(visitUuid: string, providerUuid: string, on: DbHandle): boolean {
  return updateValue(visitUuid, VISIT_HOLDER, providerUuid, on);
}

/**
 * Writes the read-status sentinel. The SAME value is written when the visit is
 * created, so this does not make "read" distinguishable from "new" — ported
 * verbatim because the real semantics are not knowable from the legacy.
 */
export function markRead(visitUuid: string, on: DbHandle): boolean {
  return updateValue(visitUuid, VISIT_READ_STATUS, VISIT_READ_STATUS_VALUE, on);
}

// ── reads ─────────────────────────────────────────────────────────────────

/** Live value for the pair, or null. */
export function findValue(visitUuid: string, typeUuid: string, on: DbHandle): string | null {
  const row = on
    .select({ value: visitAttribute.value })
    .from(visitAttribute)
    .where(and(forPair(visitUuid, typeUuid), eq(visitAttribute.voided, VOIDED_NO)))
    .limit(1)
    .get();

  return row?.value ?? null;
}

/** The write guard the legacy made every call site repeat. Skips voided rows. */
export function hasValue(
  visitUuid: string,
  typeUuid: string,
  value: string,
  on: DbHandle,
): boolean {
  const row = on
    .select({ uuid: visitAttribute.uuid })
    .from(visitAttribute)
    .where(
      and(
        forPair(visitUuid, typeUuid),
        eq(visitAttribute.value, value),
        eq(visitAttribute.voided, VOIDED_NO),
      ),
    )
    .limit(1)
    .get();

  return row !== undefined;
}

export function listByVisit(visitUuid: string, on: DbHandle): VisitAttribute[] {
  return on
    .select()
    .from(visitAttribute)
    .where(
      and(eq(visitAttribute.visit_uuid, visitUuid), eq(visitAttribute.voided, VOIDED_NO)),
    )
    .all();
}

/**
 * Clears the dirty flag on the rows named, by row uuid. A row of the same visit
 * that is not named keeps its flag.
 */
export function markSyncedByUuid(uuids: string[], on: DbHandle): void {
  if (uuids.length === 0) return;

  on.update(visitAttribute)
    .set({ sync: SYNC_CLEAN })
    .where(inArray(visitAttribute.uuid, uuids))
    .run();
}
