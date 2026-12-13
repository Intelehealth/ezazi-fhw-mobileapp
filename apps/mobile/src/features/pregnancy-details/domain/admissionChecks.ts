import { ageFrom } from '@/core/utils/age';
import { parseCount } from './admissionValues';

/** The gravida rule's three texts (Step 18). */
export type GravidaErrorKey =
  | 'pregnancyDetails.errors.gravidaRequired'
  | 'pregnancyDetails.errors.gravidaNegative'
  | 'pregnancyDetails.errors.gravidaMax';

/**
 * AdmissionValidator.validateGravida (:152-161). It runs only after step 2's section
 * rules pass, so it is not in the schema. Takes the gravida text the card shows.
 */
export function checkGravida(gravida: string): GravidaErrorKey | null {
  if (gravida === '') return 'pregnancyDetails.errors.gravidaRequired';
  const value = parseCount(gravida);
  if (value < 0) return 'pregnancyDetails.errors.gravidaNegative';
  if (value > 20) return 'pregnancyDetails.errors.gravidaMax';
  return null;
}

/**
 * The soft parity check (AdmissionDataActivity.kt:163-168): births + abortions above
 * age − 12. A missing or unreadable date of birth is age 0, as the legacy
 * (DateAndTimeUtils.java:649-651), so the warning then always shows.
 */
export function parityExceedsAge(
  births: string,
  abortions: string,
  dateOfBirth: string | null,
): boolean {
  const age = ageFrom(dateOfBirth ?? '');
  const years = age === '' ? 0 : Number(age);
  return parseCount(births.trim()) + parseCount(abortions.trim()) > years - 12;
}
