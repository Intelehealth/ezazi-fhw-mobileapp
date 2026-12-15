import { deepFreeze } from '../internal/deepFreeze';
import { BASE_RANGES } from './baseRanges';
import { boundsFromLimits, inputLimitsOf } from './inputBounds';
import type { RangeId, RangeLimit } from './types';

/**
 * The outer limit each range's min and max must stay inside when they come from server config
 * (ARCHITECTURE_RULES §7a, decided 2026-11-26). Interim: the field's keystroke limit, until the
 * clinical team sets clinical limits; then those replace the values here and nothing else changes.
 */
export const RANGE_OUTER_LIMITS: Readonly<Record<RangeId, RangeLimit>> = deepFreeze(
  Object.fromEntries(
    (Object.keys(BASE_RANGES) as RangeId[]).map((id) => [id, boundsFromLimits(inputLimitsOf(id))]),
  ) as Record<RangeId, RangeLimit>,
);

/** The outer limit of one range. */
export function getRangeOuterLimit(id: RangeId): RangeLimit {
  return RANGE_OUTER_LIMITS[id];
}
