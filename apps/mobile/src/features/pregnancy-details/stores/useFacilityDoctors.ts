import { useEffect, useState } from 'react';

import type { ProviderSummary } from '@/core/db/repositories/provider';
import { logger } from '@/core/utils/logger';

import { listFacilityDoctors } from '../data/pregnancyDetails.repository';

/** Re-exported so a component can name a doctor row: it may not import core/db. */
export type { ProviderSummary };

/**
 * The doctors at this facility, read once when the screen opens. `[]` until
 * then, and `[]` when the read fails: the legacy showed nothing either
 * (`AdmissionDataActivity.kt:668-672`). A plain hook, not a zustand store.
 */
export function useFacilityDoctors(): ProviderSummary[] {
  const [doctors, setDoctors] = useState<ProviderSummary[]>([]);

  useEffect(() => {
    let mounted = true;
    listFacilityDoctors()
      .then((rows) => {
        if (mounted) setDoctors(rows);
      })
      .catch((error: unknown) => {
        // The error only. No message on screen, as the legacy.
        logger.error('[PregnancyDetails] Doctor list failed', error);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return doctors;
}
