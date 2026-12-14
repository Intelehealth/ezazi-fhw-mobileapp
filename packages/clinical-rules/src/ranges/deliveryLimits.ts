import { DELIVERY_FIELD_ID } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import type { IntegerLimits } from './types';

/**
 * THE numbers of the Stage 3 form. Same for every client. Android source: whitelabel-master `4a010a3`,
 * `WomenDeliveryDetailsActivity.kt` (CR-normalised line numbers).
 */
export const DELIVERY_LIMITS = deepFreeze({
  // 46-47: MAX_PLACENTA_INTERVAL_MIN / WARN_PLACENTA_INTERVAL_MIN. Over the max blocks Save (281-287);
  // over the warn only shows a caution (657-661).
  placentaIntervalMaxMinutes: 60,
  placentaIntervalWarnMinutes: 30,
  // 328-335: `toInt() !in 0..10`. The dropdown (`arrays_ezazi.xml` apgar_scores) lists the same 0..10.
  apgar: { min: 0, max: 10 },
  // Birth weight has NO Android range and no code default. An admin may send one through the published config
  // (decided 2026-12-09); these are the guardrails such a bound must pass: whole grams, inside what the 5-digit
  // input can hold (`DELIVERY_INPUT_LIMITS`), in grams. Not Android numbers: a new rule.
  birthWeightOuterGrams: { min: 0, max: 99999 },
  birthWeightUnit: 'g',
} as const);

/**
 * Keystroke limits. Birth weight: `et_birth_weight_grams` is inputType number with maxLength 5
 * (`activity_women_delivery_details.xml` 692). Android has NO value range for it (decided 2026-12-09): the code
 * layers of `ranges/` do not apply; only an admin's bound does (`resolveBirthWeightBounds`).
 */
export const DELIVERY_INPUT_LIMITS = deepFreeze({
  [DELIVERY_FIELD_ID.BIRTH_WEIGHT]: { kind: 'integer', maxDigits: 5 },
} as const satisfies Record<string, IntegerLimits>);
