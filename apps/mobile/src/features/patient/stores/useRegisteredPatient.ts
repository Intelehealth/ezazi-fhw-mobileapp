import { useEffect, useState } from 'react';
import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getDb } from '@/core/db';
import { patient } from '@/core/db/schema';
import { logger } from '@/core/utils/logger';

import {
  loadRegisteredPatient,
  type RegisteredPatientSummary,
} from '../data/patientSummary.repository';

/**
 * Re-exported so a screen can name the shape it renders. Presentation may not
 * import the data folder at all, so the row type reaches the screen through
 * the same seam the row itself does.
 */
export type { RegisteredPatientSummary };

/**
 * The detail screen's read.
 *
 * A PLAIN REACT HOOK, NOT A ZUSTAND STORE, and it must stay one. It lives
 * under `stores/` because that is the folder eslint lets a screen import
 * from - presentation may not reach `features/*\/data` or `core/db` directly -
 * not because it holds app state. There is no `create()` here and nothing
 * outside the screen can read it.
 *
 * NOT a tripwire 9 violation either. That rule says clinical data lives in the
 * database rather than in a store; what this holds is the result of a read
 * that dies with the screen. Nothing on this screen writes, so the row cannot
 * go stale while it is up, and there is no second source of truth to drift.
 * The day this screen can be edited from, the one-shot half has to become a
 * `useLiveQuery` - write that down then.
 *
 * THE READ IS IN TWO HALVES because they are different shapes. The twelve
 * display fields cannot change while the screen is up, so they are read once.
 * `openmrs_id` arrives when the push lands, so it is read live. Reading
 * everything live would re-fire three queries on every unrelated write in the
 * app, for data that cannot change.
 */

/**
 * Two states, and only two. A read that finds nothing or throws lands on
 * `ready` with `patient: null` and the screen keeps its em dashes - there is
 * no error status, no error branch and no failure copy on this screen.
 */
export type RegisteredPatientState =
  | { status: 'loading' }
  | {
      status: 'ready';
      patient: RegisteredPatientSummary | null;
      patientId: string | null;
    };

/** The one-shot half on its own, before the live id is folded in. */
type LoadState =
  { status: 'loading' } | { status: 'ready'; patient: RegisteredPatientSummary | null };

export function useRegisteredPatient(patientUuid: string): RegisteredPatientState {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });

  /**
   * `loadRegisteredPatient` is synchronous, but the state machine stays: the
   * first paint happens before any effect runs, so `loading` is a real frame
   * the screen has to draw.
   *
   * Part C navigates away to edit and comes back, and an effect keyed on an
   * unchanged uuid will not re-run - it has to become `useFocusEffect` then.
   */
  useEffect(() => {
    try {
      setLoad({ status: 'ready', patient: loadRegisteredPatient(patientUuid) });
    } catch (error) {
      // The error, never the row. Everything in it is patient data, and a log
      // line is the whole response - nothing but dashes reaches the screen.
      logger.error('[PatientSummary] Load failed', error);
      setLoad({ status: 'ready', patient: null });
    }
  }, [patientUuid]);

  /**
   * The live half. One column, one table - a per-table select is the shape
   * tripwire 3 asks for, since `useLiveQuery` can miss JOIN changes.
   *
   * `getDb()` is called HERE and never at module scope: opening at import time
   * creates the database for a logged-out user (tripwire 11). The deps array
   * is not optional either - without it the query object is rebuilt every
   * render and the subscription churns.
   *
   * Nothing writes `openmrs_id` yet: `markPatientSynced` has no production
   * caller until the push orchestrator lands. The wire is correct and goes
   * live that day with no change here.
   */
  const { data } = useLiveQuery(
    getDb()
      .select({ openmrsId: patient.openmrs_id })
      .from(patient)
      .where(eq(patient.uuid, patientUuid)),
    [patientUuid],
  );

  // Data, not copy. The screen owns the fallback, because the screen owns `t`.
  const patientId = data?.[0]?.openmrsId ?? null;

  return load.status === 'loading'
    ? { status: 'loading' }
    : { status: 'ready', patient: load.patient, patientId };
}
