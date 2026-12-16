import { useEffect, useMemo } from 'react';
import { and, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getDb } from '@/core/db';
import { imageRecords, patient, patientAttribute } from '@/core/db/schema';
import { VOIDED_NO } from '@/core/db/syncFlags';
import { logger } from '@/core/utils/logger';

import {
  toRegisteredPatientSummary,
  type RegisteredPatientSummary,
} from '../data/patientSummary.repository';

/**
 * Re-exported so a screen can name the shape it renders. Presentation may not
 * import the data folder at all, so the row type reaches the screen through
 * the same seam the row itself does.
 */
export type { RegisteredPatientSummary };

/**
 * The detail screens' read.
 *
 * A PLAIN REACT HOOK, NOT A ZUSTAND STORE, and it must stay one. It lives
 * under `stores/` because that is the folder eslint lets a screen import
 * from - presentation may not reach `features/*\/data` or `core/db` directly -
 * not because it holds app state. There is no `create()` here and nothing
 * outside the screen can read it.
 *
 * NOT a tripwire 9 violation either. That rule says clinical data lives in the
 * database rather than in a store; this hook holds no copy of its own. It
 * reads the database live and hands back what the database says now.
 *
 * EVERYTHING IS READ LIVE. An edit opened from the popup or the profile saves
 * and comes back to the same screen under the same uuid, and a pull or a new
 * photo can change the patient while the screen is up. Drizzle's
 * `useLiveQuery` re-runs its query whenever its table is written, the way
 * Room's LiveData does (Arpan, 2026-12-08: "like LiveData"), so every change
 * shows here by itself.
 *
 * THREE QUERIES, ONE PER TABLE - the patient row, its attribute rows and its
 * image record - never one JOIN: tripwire 3, `useLiveQuery` can miss a change
 * that arrives through a JOIN. The mapping runs on their rows through
 * `toRegisteredPatientSummary`, the same function the repository's one-shot
 * read uses.
 *
 * The cost was weighed and accepted: each write to any of the three tables
 * re-runs three small indexed selects, for any patient.
 */

/**
 * Two states, and only two. A read that finds nothing or fails lands on
 * `ready` with `patient: null` and the screen keeps its em dashes - there is
 * no error status, no error branch and no failure copy on this screen.
 */
export type RegisteredPatientState =
  | { status: 'loading' }
  | {
      status: 'ready';
      patient: RegisteredPatientSummary | null;
      patientId: string | null;
      /** Who registered her (`creatoruuid`), for the profile's lock; null when unset. */
      creatorUuid: string | null;
    };

export function useRegisteredPatient(patientUuid: string): RegisteredPatientState {
  // Three live reads, one table each — tripwire 3: useLiveQuery can miss a
  // change that arrives through a JOIN. Each re-runs whenever its table is
  // written, so an edit, a pull or a new photo shows here by itself
  // (Arpan, 2026-12-08: "like LiveData").
  //
  // getDb() HERE, never at module scope (tripwire 11), and every query has its
  // deps array, or the query object is rebuilt each render and the
  // subscription churns. enableChangeListener is already on (tripwire 2) — the
  // openmrs_id query this replaces relied on it.
  const db = getDb();
  const rows = useLiveQuery(
    db
      .select()
      .from(patient)
      .where(and(eq(patient.uuid, patientUuid), eq(patient.voided, VOIDED_NO))),
    [patientUuid],
  );
  const attributes = useLiveQuery(
    db.select().from(patientAttribute).where(eq(patientAttribute.patientuuid, patientUuid)),
    [patientUuid],
  );
  const images = useLiveQuery(
    db.select().from(imageRecords).where(eq(imageRecords.uuid, patientUuid)),
    [patientUuid],
  );

  const error = rows.error ?? attributes.error ?? images.error;
  useEffect(() => {
    // The error, never the rows — they are patient data.
    if (error !== undefined) logger.error('[PatientSummary] Load failed', error);
  }, [error]);

  const summary = useMemo(() => {
    const row = rows.data[0];
    return row === undefined
      ? null
      : toRegisteredPatientSummary(row, attributes.data, images.data[0] ?? null);
  }, [rows.data, attributes.data, images.data]);

  if (error !== undefined) {
    return { status: 'ready', patient: null, patientId: null, creatorUuid: null };
  }

  // useLiveQuery leaves updatedAt unset until its first result, so this is the
  // real first frame, not a theoretical one.
  if (
    rows.updatedAt === undefined ||
    attributes.updatedAt === undefined ||
    images.updatedAt === undefined
  ) {
    return { status: 'loading' };
  }

  // Data, not copy. The screen owns the fallback, because the screen owns `t`.
  return {
    status: 'ready',
    patient: summary,
    patientId: rows.data[0]?.openmrs_id ?? null,
    creatorUuid: rows.data[0]?.creatoruuid ?? null,
  };
}
