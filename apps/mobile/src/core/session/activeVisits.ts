import { useEffect, useState } from 'react';
import { getDb, onTablesChanged } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';
import { encounter, visit, visitAttribute, type Visit } from '@/core/db/schema';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { logger } from '@/core/utils/logger';

// The "open, held by this nurse" rule reads these three tables; a live query sees only
// its FROM table (tripwire 3). Not tbl_obs: an observation never changes who holds a visit.
const ACTIVE_VISIT_TABLES = [visit, encounter, visitAttribute];

/**
 * The open visits this nurse holds (the visit's holder, not its creator), newest start
 * first: the one "ongoing" rule, visitRepo.findActiveVisitsByProvider, read live. Null
 * until the first read, which waits for the database to be ready. Empty with no
 * provider, and empty (logged) when the read fails. Search's ongoing list
 * (useSearchPatientLists), Home's patient cards and End Shift's patient list read it.
 */
export function useActiveVisits(): Visit[] | null {
  // `userUuid` holds the PROVIDER uuid (login stores provider.uuid).
  const providerId = useAuthStore((s) => s.userUuid);
  const dbReady = useDbBootstrapStore((s) => s.phase === 'ready');
  const [visits, setVisits] = useState<Visit[] | null>(null);

  useEffect(() => {
    if (!dbReady) return undefined;
    const read = () => {
      try {
        setVisits(
          providerId === null ? [] : visitRepo.findActiveVisitsByProvider(providerId, getDb()),
        );
      } catch (error: unknown) {
        // The error only, never the rows: they are patient data.
        logger.error('[ActiveVisits] Read failed', error);
        setVisits([]);
      }
    };
    read();
    // A burst of row writes (a sync, a card save) is answered with one read.
    return onTablesChanged(ACTIVE_VISIT_TABLES, read);
  }, [providerId, dbReady]);

  return visits;
}
