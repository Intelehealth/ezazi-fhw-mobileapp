import { getDb } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { logger } from '@/core/utils/logger';

/** What the menu's End Shift row does next. */
export type EndShiftEntry = 'open' | 'offline' | 'noneHeld';

/**
 * The checks before End Shift opens, in the legacy order (HomeActivity.java:535-597):
 * no internet → 'offline'; no open visit held by this nurse (the visit's holder, not
 * its creator) → 'noneHeld'; otherwise 'open'. A missing provider uuid holds nothing.
 * Null when a check fails (for example before the tables exist): it is logged, and
 * the caller shows nothing, as the legacy only prints the error.
 */
export async function checkEndShiftEntry(
  providerUuid: string | null,
): Promise<EndShiftEntry | null> {
  try {
    if (!(await hasInternet())) return 'offline';
    if (!providerUuid) return 'noneHeld';
    const held = visitRepo.findActiveVisitsByProvider(providerUuid, getDb());
    return held.length > 0 ? 'open' : 'noneHeld';
  } catch (error: unknown) {
    logger.error('[EndShift] Entry check failed', error);
    return null;
  }
}
