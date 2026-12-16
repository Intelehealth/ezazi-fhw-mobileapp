import {
  encounterRepo,
  obsRepo,
  patientRepo,
  visitAttributeRepo,
  visitRepo,
} from '@/core/db/repositories';
import { SYNC_CLEAN, SYNC_DIRTY } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import type * as Push from '@/core/sync/models/push';

/**
 * Writes the server's reply to a push into the database.
 *
 * PER RECORD, keyed by uuid. Never "the call returned 200, so everything
 * worked". A row the server does not accept, or does not mention at all, is
 * left dirty and goes again on the next cycle.
 *
 * CHILDREN ONLY IF SENT. The reply names parents only, so `sent` (the request
 * this reply answers, never a rebuilt one) says which children went inside
 * each. An accepted patient, visit or encounter also clears the attribute rows
 * or obs it carried. A child saved after the request was built is not in it and
 * keeps its dirty flag.
 *
 * There is no rejection list. The server does not report what it refused, so a
 * row it never names is never touched and stays dirty by itself — that needs no
 * code, no bookkeeping and no return value.
 *
 * One transaction, one savepoint per row: a row that fails is skipped, the rest are saved.
 */
export function savePushResponse(
  response: Push.PushResponse,
  sent: Push.PushRequest,
  on: DbHandle,
): void {
  // `data` is declared required, but this is parsed JSON — the type is a
  // promise about the server, not a check on it. The legacy's periodic push
  // checks it too (`SyncDAO.java:564-572`).
  const data = response.data ?? {};

  transact((outer) => {
    // `personList` is read and ignored, as the legacy does. A person has no
    // sync flag of its own in this app: it is clean when its patient is.

    eachRow(data.patientlist, outer, (row, tx) => {
      if (isVoided(row)) patientRepo.markVoidedFromServer(row.uuid, tx);

      // Every row the reply names is written, accepted or not, as the legacy
      // does (`SyncDAO.java:584`). Only an accepted row goes clean.
      patientRepo.markPatientSynced(
        row.uuid,
        row.openmrs_id ?? null,
        isAccepted(row) ? SYNC_CLEAN : SYNC_DIRTY,
        tx,
      );

      if (isAccepted(row)) {
        // The attributes ride on the person, whose uuid is the patient's.
        const carried = sent.persons.find((item) => item.uuid === row.uuid)?.attributes ?? [];
        patientRepo.markAttributesSynced(
          carried.map((item) => item.uuid),
          tx,
        );
      }
    });

    eachRow(data.visitlist, outer, (row, tx) => {
      if (isVoided(row)) visitRepo.markVoidedFromServer(row.uuid, tx);

      if (isAccepted(row)) {
        visitRepo.markSynced(row.uuid, tx);

        const carried = sent.visits.find((item) => item.uuid === row.uuid)?.attributes ?? [];
        visitAttributeRepo.markSyncedByUuid(
          carried.map((item) => item.uuid),
          tx,
        );
      }
    });

    eachRow(data.encounterlist, outer, (row, tx) => {
      if (isVoided(row)) encounterRepo.markVoidedFromServer(row.uuid, tx);

      if (isAccepted(row)) {
        encounterRepo.markSynced(row.uuid, tx);

        // Only the obs this request carried, so one saved during the wait stays dirty
        // (Arpan, 2026-12-09).
        const carried = sent.encounters.find((item) => item.uuid === row.uuid)?.obs ?? [];
        obsRepo.markSynced(
          carried.map((ob) => ob.uuid),
          tx,
        );
      }
    });
  }, on);
}

/**
 * Accepted means `sync === true`, and nothing else. Not truthy, and not "the
 * list contained it".
 *
 * The asymmetry decides it: marking a row clean wrongly loses it for ever,
 * while leaving it dirty only re-sends it. If the first real reply turns out to
 * omit the flag on accepted rows, this is the line to revisit — nothing would
 * ever be marked clean.
 *
 * The flag written is the app's own `SYNC_CLEAN` (or `SYNC_DIRTY` on a rejected
 * patient), never the echoed value. The legacy reply wrote only 'true' or 'false';
 * the other spellings on its disk came from other writers (`ObsDAO.java:105`).
 */
function isAccepted(row: Push.UuidSyncStatus): boolean {
  return row.sync === true;
}

/**
 * The reply says the server holds this row as deleted.
 *
 * Checked BEFORE the accepted branch, and whether or not the row was accepted —
 * a row can be both taken and dead. `0` and a missing field both do nothing:
 * `undefined` is not 0, and the reply has no authority to say a record is NOT
 * deleted. Only the server voids a row (this app never does), and the pull
 * writes the `voided` the server holds.
 */
function isVoided(row: Push.UuidSyncStatus): boolean {
  return row.voided === 1;
}

/**
 * Saves each row in its own savepoint (a nested `transact`). A row that throws is
 * rolled back and skipped, so it stays dirty for the next push; the rows around
 * it are still saved. No log (Arpan, 2026-12-11).
 */
function eachRow<T>(
  rows: T[] | undefined,
  on: DbHandle,
  save: (row: T, tx: DbHandle) => void,
): void {
  for (const row of rows ?? []) {
    try {
      transact((tx) => save(row, tx), on);
    } catch {
      // Rolled back to its savepoint; the row stays dirty.
    }
  }
}
