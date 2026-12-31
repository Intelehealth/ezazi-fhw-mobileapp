import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { logger } from '@/core/utils/logger';

/** What the menu's End Shift row does next. */
export type EndShiftEntry = 'open' | 'offline';

/**
 * The check before End Shift opens: no internet → 'offline', as the legacy will not hand over
 * offline (HomeActivity.java:538); otherwise 'open', even when the nurse holds no visit, and
 * End Shift shows its empty list (Arpan, 2026-12-29). Null when the check fails: it is logged,
 * and the caller shows nothing.
 */
export async function checkEndShiftEntry(): Promise<EndShiftEntry | null> {
  try {
    return (await hasInternet()) ? 'open' : 'offline';
  } catch (error: unknown) {
    logger.error('[EndShift] Entry check failed', error);
    return null;
  }
}
