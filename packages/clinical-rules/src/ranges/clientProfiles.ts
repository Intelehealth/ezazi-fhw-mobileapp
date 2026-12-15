import type { AlertOverrides, RangeOverrides, RangeProfileId, RiskScoreOverrides } from './types';

/**
 * Per-client clinical numbers: layer 2 of the three-layer rule (ARCHITECTURE_RULES §7a). Server
 * config wins over these, and these win over the Android base (`BASE_RANGES`, `ALERT_THRESHOLDS`,
 * `RISK_SCORE`), per field and per bound. A profile lists ONLY what it changes; empty = Android.
 * Clinical review for any change. Read through `RANGE_PROFILES`, `ALERT_PROFILES`, `RISK_PROFILES`.
 */

/** Validation range min/max per client. `satisfies` rejects unknown range ids. */
export const RANGE_PROFILE_DATA = {
  default: {},
  nepal: {},
} satisfies Record<RangeProfileId, RangeOverrides>;

/** Alert bound numbers per client: only bounds Android has, never a new bound. */
export const ALERT_PROFILE_DATA = {
  default: {},
  nepal: {},
} satisfies Record<RangeProfileId, AlertOverrides>;

/** Risk score numbers per client. */
export const RISK_PROFILE_DATA = {
  default: {},
  nepal: {},
} satisfies Record<RangeProfileId, RiskScoreOverrides>;
