import { useEffect, useState } from 'react';
import { getDb } from '@/core/db';
import { logger } from '@/core/utils/logger';
import { readPatientsByVisit, type ShiftPatient } from '../data/shift.repository';

/**
 * The picked patients, read back from the database by visit uuid when the screen opens
 * (route params carry ids, never rows). Empty until then, and empty (logged) on a failed read.
 */
export function usePatientsByVisit(visitUuids: readonly string[]): ShiftPatient[] {
  const [rows, setRows] = useState<ShiftPatient[]>([]);
  // A visit uuid has no comma, so the joined list is a stable key for the effect.
  const key = visitUuids.join(',');

  useEffect(() => {
    try {
      setRows(readPatientsByVisit(key === '' ? [] : key.split(','), getDb()));
    } catch (error: unknown) {
      logger.error('[EndShift] Picked patients read failed', error);
      setRows([]);
    }
  }, [key]);

  return rows;
}
