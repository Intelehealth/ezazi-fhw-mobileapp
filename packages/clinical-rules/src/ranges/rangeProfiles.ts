import { deepFreeze } from '../internal/deepFreeze';
import { BASE_RANGES } from './baseRanges';
import { RANGE_PROFILE_DATA } from './clientProfiles';
import type { FieldId, InfusionInputId } from '../constants';
import type { RangeId, RangeOverrides, RangeProfileId, RangeSource, RangeTable, ValidationRange } from './types';

/** Per-client ranges (ARCHITECTURE_RULES §7a): the data is in `clientProfiles.ts`. */
const PROFILES = RANGE_PROFILE_DATA;

export const RANGE_PROFILES: Readonly<Record<RangeProfileId, RangeOverrides>> = deepFreeze(PROFILES);

function applyOverrides(overrides: RangeOverrides): RangeTable {
  const table = {} as Record<RangeId, ValidationRange>;
  for (const id of Object.keys(BASE_RANGES) as RangeId[]) {
    table[id] = deepFreeze({ ...BASE_RANGES[id], ...overrides[id] });
  }
  return deepFreeze(table);
}

const RESOLVED: Readonly<Record<RangeProfileId, RangeTable>> = deepFreeze({
  default: applyOverrides(RANGE_PROFILES.default),
  nepal: applyOverrides(RANGE_PROFILES.nepal),
});

/** Every range for a client profile, or the resolved table itself. Throws for an unknown profile id. */
export function getValidationRanges(source: RangeSource): RangeTable {
  if (typeof source !== 'string') return source;
  const table = RESOLVED[source];
  if (!table) throw new RangeError(`Unknown validation range profile: ${String(source)}`);
  return table;
}

/** One range for a client profile or resolved table. */
export function getValidationRange(source: RangeSource, id: RangeId): ValidationRange {
  return getValidationRanges(source)[id];
}

/** The range of a field or input for a client profile or resolved table, or null when it has none. */
export function getRangeFor(source: RangeSource, id: FieldId | InfusionInputId): ValidationRange | null {
  const table = getValidationRanges(source);
  return Object.prototype.hasOwnProperty.call(table, id) ? table[id as RangeId] : null;
}

/** Every profile id, e.g. for an app test that maps each client to one. */
export function getRangeProfileIds(): readonly RangeProfileId[] {
  return Object.keys(RANGE_PROFILES) as RangeProfileId[];
}
