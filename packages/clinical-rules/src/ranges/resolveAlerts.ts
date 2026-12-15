import { deepFreeze } from '../internal/deepFreeze';
import { getAlertThresholds } from './alertThresholds';
import { boundsFromLimits, fractionDigitsOf, inputLimitsOf } from './inputBounds';
import type {
  AlertBound,
  AlertIssue,
  AlertOverrideInput,
  AlertThreshold,
  AlertThresholdId,
  RangeLimit,
  RangeProfileId,
  RangeTable,
  ResolvedAlertTable,
} from './types';

export interface ResolvedAlerts {
  readonly table: ResolvedAlertTable;
  readonly issues: readonly AlertIssue[];
}

const LOWER: readonly AlertBound[] = ['below', 'atOrBelow'];
const UPPER: readonly AlertBound[] = ['above', 'atOrAbove'];

function hasTooManyDecimals(value: number, fractionDigits: number): boolean {
  return Number(value.toFixed(fractionDigits)) !== value;
}

/** The values a nurse can enter for this field: its validation range, or else its input box. */
function enterable(id: AlertThresholdId, ranges: RangeTable): RangeLimit {
  const range = (ranges as Readonly<Record<string, RangeLimit | undefined>>)[id];
  return range ? { min: range.min, max: range.max } : boundsFromLimits(inputLimitsOf(id));
}

/** True when the lower bound sits below the upper one, so some value is not red. */
function boundsInOrder(threshold: AlertThreshold): boolean {
  const lower = LOWER.map((bound) => threshold[bound]).filter((value): value is number => value !== undefined);
  const upper = UPPER.map((bound) => threshold[bound]).filter((value): value is number => value !== undefined);
  return lower.every((low) => upper.every((high) => low < high));
}

/**
 * The alert thresholds when numbers come from server config (the three-layer rule). Only the numbers
 * of the bounds a threshold already has may change: the comparison stays Android's. A number must
 * be finite, with the field's decimals, and inside what a nurse can enter (`ranges`, the same
 * stage's resolved table), or the alert could never fire; for that reason `below` can't sit on the
 * range's min nor `above` on its max (`neverFires`). An unusable number, or bounds that cross,
 * keep the profile's threshold.
 */
export function resolveAlertTable(
  profile: RangeProfileId,
  overrides: Readonly<Record<string, AlertOverrideInput | undefined>>,
  ranges: RangeTable,
): ResolvedAlerts {
  const base = getAlertThresholds(profile);
  const issues: AlertIssue[] = [];
  const table = { ...base } as Record<AlertThresholdId, AlertThreshold>;

  for (const [key, override] of Object.entries(overrides)) {
    if (!Object.prototype.hasOwnProperty.call(base, key)) {
      issues.push({ kind: 'unknownAlert', id: key });
      continue;
    }
    if (!override) continue;
    const id = key as AlertThresholdId;
    const next: Record<string, unknown> = { ...base[id] };
    const limit = enterable(id, ranges);
    for (const [bound, value] of Object.entries(override)) {
      if (value === undefined || value === null) continue;
      if (!Object.prototype.hasOwnProperty.call(base[id], bound) || bound === 'androidSource') {
        issues.push({ kind: 'unknownBound', id, bound });
        continue;
      }
      const name = bound as AlertBound;
      if (!Number.isFinite(value) || hasTooManyDecimals(value, fractionDigitsOf(id))) {
        issues.push({ kind: 'invalidValue', id, bound: name, value });
      } else if (value < limit.min || value > limit.max) {
        issues.push({ kind: 'outsideInputRange', id, bound: name, value, range: limit });
      } else if ((name === 'below' && value <= limit.min) || (name === 'above' && value >= limit.max)) {
        issues.push({ kind: 'neverFires', id, bound: name, value, range: limit });
      } else {
        next[name] = value;
      }
    }
    const candidate = next as unknown as AlertThreshold;
    if (!boundsInOrder(candidate)) {
      issues.push({ kind: 'boundsCrossed', id });
      continue;
    }
    table[id] = candidate;
  }

  return { table: deepFreeze(table) as ResolvedAlertTable, issues: deepFreeze(issues) };
}
