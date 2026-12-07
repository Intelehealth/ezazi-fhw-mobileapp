import { encounterRepo, patientRepo, visitRepo } from '@/core/db/repositories';
import { SYNC_CLEAN } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import type * as Push from '@/core/sync/models/push';

/**
 * Writes the server's reply to a push into the database.
 *
 * PER RECORD, keyed by uuid. Never "the call returned 200, so everything
 * worked". A row the server does not accept, or does not mention at all, is
 * left dirty and goes again on the next cycle.
 *
 * PARENTS ONLY. The reply has four lists and none of them is an obs list.
 * Children — observations, patient attributes, visit attributes — are cleared
 * by the PULL, when the server sends the rows back down and the pull writers
 * land them clean. Between the push and the pull they stay dirty; if the pull
 * fails they simply go again. Nothing here touches them.
 *
 * There is no rejection list. The server does not report what it refused, so a
 * row it never names is never touched and stays dirty by itself — that needs no
 * code, no bookkeeping and no return value.
 *
 * One transaction. A reply is applied whole or not at all.
 */
export function savePushResponse(response: Push.PushResponse, on: DbHandle): void {
  // `data` is declared required, but this is parsed JSON — the type is a
  // promise about the server, not a check on it. The legacy dereferences the
  // reply with no guard and takes its sync worker down when a piece is missing.
  const data = response.data ?? {};

  transact((tx) => {
    // `personList` is read and ignored, as the legacy does. A person has no
    // sync flag of its own in this app: it is clean when its patient is.

    for (const row of data.patientlist ?? []) {
      if (isVoided(row)) patientRepo.markVoidedFromServer(row.uuid, tx);

      // `openmrs_id` is the identifier the server mints, and this reply is the
      // only place the app ever learns it. A reply that carries none must not
      // wipe the one already held — that is what the `?? null` tells
      // `markPatientSynced`.
      if (isAccepted(row)) {
        patientRepo.markPatientSynced(row.uuid, row.openmrs_id ?? null, SYNC_CLEAN, tx);
      }
    }

    for (const row of data.visitlist ?? []) {
      if (isVoided(row)) visitRepo.markVoidedFromServer(row.uuid, tx);

      if (isAccepted(row)) visitRepo.markSynced(row.uuid, tx);
    }

    for (const row of data.encounterlist ?? []) {
      if (isVoided(row)) encounterRepo.markVoidedFromServer(row.uuid, tx);

      // The encounter goes clean; its observations do not. They are the pull's
      // to clear — see the note at the top of this file.
      if (isAccepted(row)) encounterRepo.markSynced(row.uuid, tx);
    }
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
 * The flag written is the app's own `SYNC_CLEAN`, never the echoed value. The
 * legacy wrote `getSyncd().toString()` straight into the column, which is where
 * its seven spellings came from.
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
 * deleted, so un-voiding here would undo a local deletion that has not been
 * pushed yet.
 */
function isVoided(row: Push.UuidSyncStatus): boolean {
  return row.voided === 1;
}
