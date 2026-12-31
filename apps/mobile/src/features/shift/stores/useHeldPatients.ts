import { useEffect, useState } from 'react';
import { getDb, onTablesChanged } from '@/core/db';
import { obs, patient } from '@/core/db/schema';
import { useActiveVisits } from '@/core/session/activeVisits';
import { logger } from '@/core/utils/logger';
import { readHeldPatients, type ShiftPatient } from '../data/shift.repository';

/** Re-exported so a screen can name a row: it may not import data/. */
export type { ShiftPatient };

// The cards also read these two, which the active-visits read does not watch: the patient
// (name and ID) and the obs (the bed End Shift searches).
const CARD_TABLES = [obs, patient];

/**
 * End Shift's patients: the open visits this nurse holds, read live. Null until those
 * visits have been read; empty (logged) when the read fails.
 */
export function useHeldPatients(): ShiftPatient[] | null {
  const visits = useActiveVisits();
  const [rows, setRows] = useState<ShiftPatient[] | null>(null);

  useEffect(() => {
    if (visits === null) return undefined;
    const read = () => {
      try {
        setRows(readHeldPatients(visits, getDb()));
      } catch (error: unknown) {
        // The error only, never the rows: they are patient data.
        logger.error('[EndShift] Patient read failed', error);
        setRows([]);
      }
    };
    read();
    return onTablesChanged(CARD_TABLES, read);
  }, [visits]);

  return rows;
}
