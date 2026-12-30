import { javaTrim } from '@ezazi/clinical-rules';

import type { FieldLimits, FieldPath } from '@/core/config/published';
import { isoDayOf, shiftIsoDay, storedDayToIso } from '@/core/utils/datetime';

type Limit = NonNullable<FieldLimits['minDate']>;

/** What a limit that names another field can read: the visit's active-labour day and the form's own dates, as `YYYY-MM-DD`. */
export interface DateLimitSources {
  /** The visit's ACTIVE_LABOR_DIAGNOSED value as stored (`dd/MM/yyyy <time>`), or null. */
  activeLabourDiagnosed: string | null;
  /** The delivery date the nurse picked, or null. */
  deliveryDate: string | null;
}

const ACTIVE_LABOUR_FIELD: FieldPath = 'visitDetails.labourDetails.activeLabourDate';
const DELIVERY_DATE_FIELD: FieldPath = 'stage3.deliveryDetails.deliveryDate';

function referencedDay(field: string, sources: DateLimitSources): string | null {
  if (field === ACTIVE_LABOUR_FIELD) {
    // The stored `dd/MM/yyyy <time>`, trimmed as Android trims it (javaTrim), then the day before the first space.
    const stored = sources.activeLabourDiagnosed;
    const day = stored === null ? undefined : javaTrim(stored).split(' ')[0];
    return day ? storedDayToIso(day) : null;
  }
  if (field === DELIVERY_DATE_FIELD) return sources.deliveryDate;
  return null;
}

/**
 * One end of a date range as the picker needs it (`YYYY-MM-DD`), or null (no limit): a day moved from today
 * (`{ value: -10, unit: 'days' }`; 0 is today), or another field's day, optionally moved. A limit this form cannot read
 * (an unknown field, a unit finer than a day) is no limit: the package's checks still run on Save.
 */
export function resolveDateLimit(limit: Limit | undefined, now: number, sources: DateLimitSources): string | null {
  if (!limit) return null;
  const base = limit.field ? referencedDay(limit.field, sources) : isoDayOf(now);
  if (base === null) return null;
  if (limit.value === undefined || limit.unit === undefined) return base;
  if (limit.unit === 'minutes' || limit.unit === 'hours') return base; // a day picker cannot show it
  return shiftIsoDay(base, limit.value, limit.unit);
}

/** The day (`YYYY-MM-DD`) of a limit source, as `resolveDateLimit` reads it. */
export function activeLabourDay(sources: DateLimitSources): string | null {
  return referencedDay(ACTIVE_LABOUR_FIELD, sources);
}

/**
 * An admin's range made safe for the picker: it must still reach every day Save accepts. The latest day is never
 * earlier than today (Save accepts any past day up to now), and the earliest day is never later than the earliest day
 * Save accepts (`floor`: the active-labour day for the delivery date, the delivery date for the placenta date). With no
 * `floor` (the check is skipped on Save) there is no earliest day. A wider admin range is kept as it is.
 */
export function clampDateLimits(
  limits: { minDate: string | null; maxDate: string | null },
  today: string,
  floor: string | null,
): { minDate: string | null; maxDate: string | null } {
  const maxDate = limits.maxDate !== null && limits.maxDate < today ? today : limits.maxDate;
  const minDate = floor === null ? null : limits.minDate !== null && limits.minDate > floor ? floor : limits.minDate;
  return { minDate, maxDate };
}
