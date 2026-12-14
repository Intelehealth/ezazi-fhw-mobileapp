import { deepFreeze } from '../internal/deepFreeze';
import { DELIVERY_LIMITS } from './deliveryLimits';

/** An admin's birth weight limits in grams. A missing side is not limited. No code default (Android has none). */
export interface BirthWeightBounds {
  readonly min?: number;
  readonly max?: number;
}

/** What the published config sends for the birth weight field (`validation.min`, `max`, `unit`). */
export interface BirthWeightBoundsInput {
  readonly min?: number | null;
  readonly max?: number | null;
  readonly unit?: string;
}

/**
 * Why a sent bound is not used. `notWholeNumber`: grams are whole. `outsideOuterLimit`: outside
 * `DELIVERY_LIMITS.birthWeightOuterGrams`. `minAboveMax`: min is above max (both dropped). `unitMismatch`: a unit that
 * is not grams (both dropped). `bound` names the side a one-sided drop concerns.
 */
export type BirthWeightBoundIssue =
  | { readonly kind: 'notWholeNumber' | 'outsideOuterLimit'; readonly bound: 'min' | 'max' }
  | { readonly kind: 'minAboveMax' | 'unitMismatch' };

export interface ResolvedBirthWeightBounds {
  readonly bounds: BirthWeightBounds;
  readonly issues: readonly BirthWeightBoundIssue[];
}

/**
 * The birth weight limits an admin sent, after the guardrails. Layer 3 only (there is no Android base and no
 * client profile for this number, so the clinical sign-off switch has nothing to hold back). A bad side drops
 * only itself; a unit that is not grams or min above max drops both. Pure.
 */
export function resolveBirthWeightBounds(sent: BirthWeightBoundsInput | undefined): ResolvedBirthWeightBounds {
  const issues: BirthWeightBoundIssue[] = [];
  if (!sent) return deepFreeze({ bounds: {}, issues });
  if (sent.unit !== undefined && sent.unit !== DELIVERY_LIMITS.birthWeightUnit) {
    return deepFreeze({ bounds: {}, issues: [{ kind: 'unitMismatch' }] });
  }
  const outer = DELIVERY_LIMITS.birthWeightOuterGrams;
  const accept = (value: number | null | undefined, bound: 'min' | 'max'): number | undefined => {
    if (value === undefined || value === null) return undefined;
    if (!Number.isInteger(value)) {
      issues.push({ kind: 'notWholeNumber', bound });
      return undefined;
    }
    if (value < outer.min || value > outer.max) {
      issues.push({ kind: 'outsideOuterLimit', bound });
      return undefined;
    }
    return value;
  };
  const min = accept(sent.min, 'min');
  const max = accept(sent.max, 'max');
  if (min !== undefined && max !== undefined && min > max) {
    return deepFreeze({ bounds: {}, issues: [...issues, { kind: 'minAboveMax' }] });
  }
  return deepFreeze({
    bounds: { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) },
    issues,
  });
}
