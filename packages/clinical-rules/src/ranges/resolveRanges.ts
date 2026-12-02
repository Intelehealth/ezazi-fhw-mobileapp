import { deepFreeze } from '../internal/deepFreeze';
import { fractionDigitsOf } from './inputBounds';
import { RANGE_OUTER_LIMITS } from './rangeLimits';
import { getValidationRanges } from './rangeProfiles';
import type {
  RangeId,
  RangeIssue,
  RangeOverrideInput,
  RangeProfileId,
  ResolvedRangeTable,
  ValidationRange,
} from './types';

export interface ResolvedRanges {
  readonly table: ResolvedRangeTable;
  readonly issues: readonly RangeIssue[];
}

type Bound = 'min' | 'max';

function hasTooManyDecimals(value: number, fractionDigits: number): boolean {
  return Number(value.toFixed(fractionDigits)) !== value;
}

/** One bound: the server value inside the outer limit, else the base value. */
function resolveBound(id: RangeId, bound: Bound, sent: number | null | undefined, base: number, issues: RangeIssue[]): number {
  if (sent === undefined || sent === null) return base;
  if (!Number.isFinite(sent) || hasTooManyDecimals(sent, fractionDigitsOf(id))) {
    issues.push({ kind: 'invalidValue', id, bound, value: sent });
    return base;
  }
  const limit = RANGE_OUTER_LIMITS[id];
  const used = Math.min(Math.max(sent, limit.min), limit.max);
  if (used !== sent) issues.push({ kind: 'clamped', id, bound, value: sent, usedValue: used });
  return used;
}

/**
 * The ranges checks use when min/max come from server config (decided 2026-11-26). Only min and
 * max change; unit, decimals and the checks stay the package's. A value outside its outer limit
 * is clamped; an unusable one, or a pair with min ≥ max, keeps the profile's value. An override
 * sent without its unit and decimals, or in another unit or with other decimals, is not used at all
 * (`unitOrDecimalsMissing`, `unitMismatch`, `decimalsMismatch`).
 */
export function resolveRangeTable(
  profile: RangeProfileId,
  overrides: Readonly<Record<string, RangeOverrideInput | undefined>>,
): ResolvedRanges {
  const base = getValidationRanges(profile);
  const issues: RangeIssue[] = [];
  const table = { ...base } as Record<RangeId, ValidationRange>;

  for (const [key, override] of Object.entries(overrides)) {
    if (!Object.prototype.hasOwnProperty.call(base, key)) {
      issues.push({ kind: 'unknownRange', id: key });
      continue;
    }
    if (!override) continue;
    const id = key as RangeId;
    // The server's numbers are only meaningful in the package's unit and decimals, so both must be
    // sent with them and match; otherwise none is used.
    const sendsNumbers = (override.min !== undefined && override.min !== null) || (override.max !== undefined && override.max !== null);
    if (sendsNumbers && (typeof override.unit !== 'string' || typeof override.decimals !== 'number')) {
      issues.push({ kind: 'unitOrDecimalsMissing', id });
      continue;
    }
    if (typeof override.unit === 'string' && override.unit !== base[id].unit) {
      issues.push({ kind: 'unitMismatch', id, sent: override.unit, expected: base[id].unit });
      continue;
    }
    if (typeof override.decimals === 'number' && override.decimals !== fractionDigitsOf(id)) {
      issues.push({ kind: 'decimalsMismatch', id, sent: override.decimals, expected: fractionDigitsOf(id) });
      continue;
    }
    const min = resolveBound(id, 'min', override.min, base[id].min, issues);
    const max = resolveBound(id, 'max', override.max, base[id].max, issues);
    if (min >= max) {
      issues.push({ kind: 'minNotBelowMax', id, min, max });
      continue;
    }
    table[id] = { ...base[id], min, max };
  }

  return { table: deepFreeze(table) as ResolvedRangeTable, issues: deepFreeze(issues) };
}
