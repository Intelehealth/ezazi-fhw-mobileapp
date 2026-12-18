import { deepFreeze } from '../internal/deepFreeze';
import { getRiskScore } from './riskScore';
import type {
  RangeProfileId,
  ResolvedRiskScore,
  RiskIssue,
  RiskScoreKey,
  RiskScoreOverrideInput,
  RiskScoreValues,
} from './types';

export interface ResolvedRisk {
  readonly score: ResolvedRiskScore;
  readonly issues: readonly RiskIssue[];
}

const KEYS: readonly RiskScoreKey[] = ['redObs', 'cervixStalled', 'highAbove', 'mediumFrom'];

/**
 * The risk numbers when they come from server config (the three-layer rule). Each must be a finite
 * number of 0 or more; `mediumFrom` must stay below `highAbove`, or the cut-offs keep the profile's
 * values. No other limit is invented here: the clinical team sets one before server values apply.
 * The cervix hour limits stay the package's.
 */
export function resolveRiskScore(profile: RangeProfileId, overrides: RiskScoreOverrideInput | null | undefined): ResolvedRisk {
  const base = getRiskScore(profile);
  const issues: RiskIssue[] = [];
  const next: Record<RiskScoreKey, number> = {
    redObs: base.redObs,
    cervixStalled: base.cervixStalled,
    highAbove: base.highAbove,
    mediumFrom: base.mediumFrom,
  };

  for (const [key, value] of Object.entries(overrides ?? {})) {
    if (!KEYS.includes(key as RiskScoreKey)) {
      issues.push({ kind: 'unknownRiskKey', key });
      continue;
    }
    if (value === undefined || value === null) continue;
    if (!Number.isFinite(value) || value < 0) {
      issues.push({ kind: 'invalidValue', key: key as RiskScoreKey, value });
      continue;
    }
    next[key as RiskScoreKey] = value;
  }

  if (next.mediumFrom >= next.highAbove) {
    issues.push({ kind: 'cutOffsCrossed', mediumFrom: next.mediumFrom, highAbove: next.highAbove });
    next.mediumFrom = base.mediumFrom;
    next.highAbove = base.highAbove;
  }

  const score: RiskScoreValues = { ...base, ...next };
  return { score: deepFreeze(score) as ResolvedRiskScore, issues: deepFreeze(issues) };
}
