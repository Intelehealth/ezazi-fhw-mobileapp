import { getDb } from '@/core/db';
import { patientRepo, visitRepo } from '@/core/db/repositories';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { logger } from '@/core/utils/logger';

/** What the menu's End Shift row does next. */
export type EndShiftEntry = 'open' | 'offline' | 'noneHeld';

/**
 * The checks before End Shift opens, in the legacy order (HomeActivity.java:535-597):
 * no internet → 'offline'; database not ready, or no open visit this nurse holds (as its
 * holder, not its creator) that End Shift's list can show → 'noneHeld'; otherwise 'open'.
 * A missing provider uuid holds nothing. Null when a check fails: it is logged, and the
 * caller shows nothing, as the legacy only prints the error.
 */
export async function checkEndShiftEntry(
  providerUuid: string | null,
): Promise<EndShiftEntry | null> {
  try {
    if (!(await hasInternet())) return 'offline';
    if (!providerUuid) return 'noneHeld';
    // End Shift's list reads nothing until the database is ready, so the check waits too.
    if (useDbBootstrapStore.getState().phase !== 'ready') return 'noneHeld';
    const db = getDb();
    // The legacy's check and list are one read. End Shift's list (readHeldPatients) leaves
    // out a visit whose patient is missing or voided, so this check does too.
    const listed = visitRepo.findActiveVisitsByProvider(providerUuid, db).some((visit) => {
      if (!visit.patientuuid) return false;
      return patientRepo.findByUuid(visit.patientuuid, db) !== null;
    });
    return listed ? 'open' : 'noneHeld';
  } catch (error: unknown) {
    logger.error('[EndShift] Entry check failed', error);
    return null;
  }
}
