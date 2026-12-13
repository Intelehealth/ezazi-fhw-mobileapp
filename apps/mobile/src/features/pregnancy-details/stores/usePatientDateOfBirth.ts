import { useMemo } from 'react';

import { logger } from '@/core/utils/logger';

import { readDateOfBirth } from '../data/pregnancyDetails.repository';

/**
 * Her stored date of birth, for the parity-vs-age warning. Read once per
 * patient. Null when there is none or the read fails (logged); the warning
 * then counts her age as 0, as the legacy does (`DateAndTimeUtils.java:649-651`).
 */
export function usePatientDateOfBirth(patientUuid: string): string | null {
  return useMemo(() => {
    try {
      return readDateOfBirth(patientUuid);
    } catch (error) {
      // The error only, never her data.
      logger.error('[PregnancyDetails] Date of birth read failed', error);
      return null;
    }
  }, [patientUuid]);
}
