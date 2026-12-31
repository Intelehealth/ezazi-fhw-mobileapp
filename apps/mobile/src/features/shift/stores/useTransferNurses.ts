import { useEffect, useState } from 'react';
import { logger } from '@/core/utils/logger';
import { listTransferNurses, type ShiftNurse } from '../data/shift.repository';

/** Re-exported so a screen can name a row: it may not import data/. */
export type { ShiftNurse };

/**
 * The nurses who can take the patients, read once when the screen opens. Empty until then,
 * and empty (logged) when the read fails, as the doctor list in Pregnancy Details.
 */
export function useTransferNurses(): ShiftNurse[] {
  const [nurses, setNurses] = useState<ShiftNurse[]>([]);

  useEffect(() => {
    let mounted = true;
    listTransferNurses()
      .then((rows) => {
        if (mounted) setNurses(rows);
      })
      .catch((error: unknown) => {
        logger.error('[EndShift] Nurse list failed', error);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return nurses;
}
