import { useCallback, useRef, useState } from 'react';

import { logger } from '@/core/utils/logger';

import { saveAdmission } from '../data/pregnancyDetails.repository';
import type { PregnancyDetailsFormValues } from '../domain/pregnancyDetailsForm.schema';

export type AdmissionSaveResult =
  { ok: true; visitUuid: string } | { ok: false; reason: 'busy' | 'failed' };

export interface AdmissionSave {
  isSaving: boolean;
  save: (patientUuid: string, form: PregnancyDetailsFormValues) => Promise<AdmissionSaveResult>;
}

/**
 * Start Observation's save. The double-tap guard is a ref, so two taps in one
 * frame cannot both save. A failure clears it; a save that worked keeps it,
 * as the legacy `isWriting` does (`AdmissionDataActivity.kt:176-214`).
 */
export function useAdmissionSave(): AdmissionSave {
  const busy = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const save = useCallback(
    async (patientUuid: string, form: PregnancyDetailsFormValues): Promise<AdmissionSaveResult> => {
      if (busy.current) return { ok: false, reason: 'busy' };
      busy.current = true;
      setIsSaving(true);
      try {
        return { ok: true, visitUuid: await saveAdmission(patientUuid, form) };
      } catch (error) {
        // The error only, never the form: it is patient data.
        logger.error('[PregnancyDetails] Save failed', error);
        busy.current = false;
        setIsSaving(false);
        return { ok: false, reason: 'failed' };
      }
    },
    [],
  );

  return { isSaving, save };
}
