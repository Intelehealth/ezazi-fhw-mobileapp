import { useEffect, useState } from 'react';
import { useRiskScore } from '@/core/config/published';
import { getDb, onTablesChanged } from '@/core/db';
import { obs, patient } from '@/core/db/schema';
import { useActiveVisits } from '@/core/session/activeVisits';
import { logger } from '@/core/utils/logger';
import { readHomePatients, type HomePatientRow } from '../data/homePatients.repository';

// The cards also read these two, which the active-visits read does not watch. A change to
// a visit, a card or a visit attribute (the risk) arrives here as a new list of visits.
const CARD_TABLES = [obs, patient];

/**
 * Home's patient cards, most urgent first, read live. Null until the visits this nurse
 * holds have been read (that waits for the database to be ready). Empty (logged) when the
 * read fails. Read again when the risk numbers in use change. A plain React hook: it lives
 * in stores/ because a screen may import from there.
 */
export function useHomePatients(): HomePatientRow[] | null {
  const visits = useActiveVisits();
  // The risk cut-offs in use (package numbers, client profile, admin config once signed off).
  // The same object until a new config is in effect, so it is safe in the effect's deps.
  const cutOffs = useRiskScore();
  const [rows, setRows] = useState<HomePatientRow[] | null>(null);

  useEffect(() => {
    if (visits === null) return undefined;
    const read = () => {
      try {
        setRows(readHomePatients(visits, cutOffs, getDb()));
      } catch (error: unknown) {
        // The error only, never the rows: they are patient data.
        logger.error('[HomePatients] Read failed', error);
        setRows([]);
      }
    };
    read();
    // A burst of writes (a card save, a sync) is answered with one read.
    return onTablesChanged(CARD_TABLES, read);
  }, [visits, cutOffs]);

  return rows;
}
