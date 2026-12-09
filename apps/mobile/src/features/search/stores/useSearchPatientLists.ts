import { useEffect, useMemo, useState } from 'react';
import { and, desc, eq, getTableName } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { addDatabaseChangeListener } from 'expo-sqlite';

import { getDb } from '@/core/db';
import { patientAttributeTypes } from '@/core/db/constants';
import { visitRepo } from '@/core/db/repositories';
import {
  encounter,
  patient,
  patientAttribute,
  visit,
  visitAttribute,
  type Visit,
} from '@/core/db/schema';
import { VOIDED_NO } from '@/core/db/syncFlags';
import { useAuthStore } from '@/core/session/auth.store';
import { logger } from '@/core/utils/logger';

import { toPatientListItem } from '../data/patientList.repository';
import type { PatientListItem } from '../domain/searchPatient.types';

/**
 * Two states, and only two. A read that fails lands on `ready` with empty
 * lists: the screen draws a blank page, the same as having no patients. There
 * is no error status and no failure copy on this screen.
 */
export type SearchPatientLists =
  | { status: 'loading' }
  | { status: 'ready'; all: PatientListItem[]; ongoing: PatientListItem[] };

/** Module level, so an empty list is the same array every render. */
const EMPTY: PatientListItem[] = [];

// Ongoing depends on these three. A write to any of them re-runs the one rule.
// Set<string>: the listener reports the table name as a plain string.
const ONGOING_TABLES = new Set<string>([
  getTableName(visit),
  getTableName(encounter),
  getTableName(visitAttribute),
]);

/**
 * The two lists Search Patient shows. A plain React hook, not a zustand store:
 * it lives in stores/ only because a screen may import from there. It holds no
 * copy of the data.
 */
export function useSearchPatientLists(): SearchPatientLists {
  // getDb() here, never at module scope (tripwire 11). Local and pulled
  // dateCreated differ in shape, so same-day rows may not sort exactly.
  const db = getDb();
  const patients = useLiveQuery(
    db
      .select()
      .from(patient)
      .where(eq(patient.voided, VOIDED_NO))
      .orderBy(desc(patient.dateCreated)),
    [],
  );

  // The phone is an attribute row, its own table, so it is its own live read.
  const phoneRows = useLiveQuery(
    db
      .select()
      .from(patientAttribute)
      .where(
        and(
          eq(patientAttribute.person_attribute_type_uuid, patientAttributeTypes.ATTR_PHONE_NUMBER),
          eq(patientAttribute.voided, VOIDED_NO),
        ),
      ),
    [],
  );

  const loadError = patients.error ?? phoneRows.error;
  useEffect(() => {
    // The error, never the rows — they are patient data.
    if (loadError !== undefined) logger.error('[SearchPatient] Load failed', loadError);
  }, [loadError]);

  // Patient uuid → phone, the first live row of each, as the profile reads it.
  const phones = useMemo(() => {
    const byPatient = new Map<string, string>();
    for (const row of phoneRows.data) {
      const { patientuuid, value } = row;
      if (patientuuid && value != null && !byPatient.has(patientuuid)) {
        byPatient.set(patientuuid, value);
      }
    }
    return byPatient;
  }, [phoneRows.data]);

  // `(row) => ...`, never `.map(toPatientListItem)`: `map` would pass its index as the phone.
  const all = useMemo(
    () => patients.data.map((row) => toPatientListItem(row, phones.get(row.uuid) ?? null)),
    [patients.data, phones],
  );

  // `userUuid` holds the PROVIDER uuid (login stores provider.uuid, auth.store.ts:138).
  const providerId = useAuthStore((s) => s.userUuid);
  const [activeVisits, setActiveVisits] = useState<Visit[] | null>(null);

  // `findActiveVisitsByProvider` is the ONE "ongoing" rule (open, and held by
  // this provider, visit.ts:26-66). It stays in the repository; this only calls it.
  useEffect(() => {
    const read = () => {
      try {
        setActiveVisits(
          providerId === null ? [] : visitRepo.findActiveVisitsByProvider(providerId, getDb()),
        );
      } catch (error) {
        logger.error('[SearchPatient] Ongoing read failed', error);
        setActiveVisits([]);
      }
    };
    read();

    // useLiveQuery sees only its FROM table (tripwire 3), so watch all three and
    // re-run the rule: the listener useLiveQuery uses inside (core/db/index.ts:32).
    const subscription = addDatabaseChangeListener(({ tableName }) => {
      if (ONGOING_TABLES.has(tableName)) read();
    });
    return () => subscription.remove();
  }, [providerId]);

  // Visits come newest first; keep that order. One open visit per patient, so one row each.
  // The name and the id come from the live All list, so a patient edit shows on both tabs.
  const ongoing = useMemo(() => {
    const byUuid = new Map(all.map((item) => [item.uuid, item]));
    return (activeVisits ?? []).flatMap((v) => {
      const item = v.patientuuid === null ? undefined : byUuid.get(v.patientuuid);
      return item === undefined ? [] : [item];
    });
  }, [activeVisits, all]);

  if (loadError !== undefined) return { status: 'ready', all: EMPTY, ongoing: EMPTY };

  // useLiveQuery leaves updatedAt unset until its first result, so this is the
  // real first frame, not a theoretical one.
  if (
    patients.updatedAt === undefined ||
    phoneRows.updatedAt === undefined ||
    activeVisits === null
  ) {
    return { status: 'loading' };
  }

  return { status: 'ready', all, ongoing };
}
