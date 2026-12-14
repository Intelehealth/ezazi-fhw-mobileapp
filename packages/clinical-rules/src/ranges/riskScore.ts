import { deepFreeze } from '../internal/deepFreeze';
import { RISK_PROFILE_DATA } from './clientProfiles';
import type { RangeProfileId, RiskScoreOverrides, RiskScoreValues } from './types';

/**
 * Risk score numbers, as Android (whitelabel-master 4a010a3, unchanged since b3ddd15): `AlertScoreCalculator.calculateUpdated`
 * (R = 1), `CervixPlotConfig` (cervix limits, +2) and `VisitQueryResultBinder` (list order cut-offs).
 */
export const RISK_SCORE: RiskScoreValues = deepFreeze({
  redObs: 1,
  cervixStalled: 2,
  cervixLimitHoursByCm: { 9: 2, 8: 2.5, 7: 3, 6: 5, 5: 6 } as Readonly<Record<number, number>>,
  highAbove: 3.5,
  mediumFrom: 0.5,
});

/** Per-client risk numbers (the three-layer rule): the data is in `clientProfiles.ts`. */
const PROFILES = RISK_PROFILE_DATA;

export const RISK_PROFILES: Readonly<Record<RangeProfileId, RiskScoreOverrides>> = deepFreeze(PROFILES);

/** The risk numbers of a client profile. Throws for an unknown profile id. */
export function getRiskScore(profile: RangeProfileId): RiskScoreValues {
  const overrides = RISK_PROFILES[profile];
  if (!overrides) throw new RangeError(`Unknown risk profile: ${String(profile)}`);
  return deepFreeze({ ...RISK_SCORE, ...overrides });
}
