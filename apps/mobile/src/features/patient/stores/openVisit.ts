import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getDb } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';
import { logger } from '@/core/utils/logger';

/**
 * Her open visit's uuid, or null. Start Visit reads it at the tap, as the legacy
 * does (PatientDetailActivity.java:479-492). The "open" rule is visitRepo's own;
 * this only calls it. It sits in stores/ because a screen may not import core/db.
 */
export function findOpenVisitUuid(patientUuid: string): string | null {
  return visitRepo.findActiveVisitUuid(patientUuid, getDb()); // getDb() here, never at module scope
}

/** The label's read: a failure counts as no open visit, the safe label. */
function readOpenVisitUuid(patientUuid: string): string | null {
  try {
    return findOpenVisitUuid(patientUuid);
  } catch (error: unknown) {
    // The error only, never patient data.
    logger.error('[OpenVisit] Read failed', error);
    return null;
  }
}

/**
 * Her open visit's uuid, for the Start Visit label. Read before the first draw,
 * as the legacy's onCreate (PatientDetailActivity.java:291), and again each time
 * the screen comes into view, like its onResume (:457-463).
 * Not a live query: the "open" rule joins tbl_encounter (tripwire 3).
 */
export function useOpenVisitUuid(patientUuid: string): string | null {
  const [openVisitUuid, setOpenVisitUuid] = useState(() => readOpenVisitUuid(patientUuid));

  useFocusEffect(
    useCallback(() => {
      setOpenVisitUuid(readOpenVisitUuid(patientUuid));
    }, [patientUuid]),
  );

  return openVisitUuid;
}
