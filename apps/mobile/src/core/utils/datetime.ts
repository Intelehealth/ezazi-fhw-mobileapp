import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import utc from 'dayjs/plugin/utc';
import { MS_PER_MINUTE, formatUtcTimestamp, parseUtcTimestamp } from '@ezazi/clinical-rules';

dayjs.extend(customParseFormat);
dayjs.extend(utc);

/**
 * Timestamps for storage and the wire. Deliberately separate from
 * `calendar.ts`, which formats for display and branches on the deployment's
 * calendar system — these values go to SQLite and to the server, so they must
 * never be localised, never Bikram Sambat, and never deployment-dependent.
 */

// ── Storage ──────────────────────────────────────────────────────────────────

/** The current time in epoch ms: every "now" in app code comes from here (date rule: all date code via datetime.ts). */
export function nowMs(): number {
  return Date.now();
}

/**
 * The legacy's local clock, `DateAndTimeUtils.currentDateTime()`: Java's
 * `yyyy-MM-dd'T'HH:mm:ss.SSSZ` in LOCAL time. dayjs's `ZZ` is the no-colon
 * offset that matches Java's `Z`. Changing this changes what the server receives.
 */
export function localIsoTimestamp(at?: number): string {
  return dayjs(at).format('YYYY-MM-DDTHH:mm:ss.SSSZZ');
}

/**
 * A DIFFERENT shape, in UTC: `yyyy-MM-dd HH:mm:ss`, no T, no millis, no offset.
 * The legacy uses a separate pattern for its UTC clock (`AppConstants.UTC_FORMAT`)
 * from its local one, and the pull sends this shape too — so a column holding
 * both would sort ' ' (0x20) below 'T' (0x54) and put every local row above
 * every pulled one whatever the real time. Each column takes the legacy's clock:
 * DB_CONVENTIONS.md "UTC exceptions" lists the UTC ones; the rest are local.
 */
export function utcIsoTimestamp(at?: number): string {
  return formatUtcTimestamp(at ?? Date.now());
}

/** Epoch ms as ISO 8601 (UTC), the form the UI layer passes dates around in. */
export function epochToIso(ms: number): string {
  return new Date(ms).toISOString();
}

/** A stored `yyyy-MM-dd HH:mm:ss` UTC time as ISO 8601 for the UI, or null when unreadable. */
export function utcTimestampToIso(text: string | null): string | null {
  const ms = text ? parseUtcTimestamp(text) : null;
  return ms === null ? null : epochToIso(ms);
}

// ── Arithmetic ───────────────────────────────────────────────────────────────
// Shared so no caller repeats date maths (Kaveri, 2026-10-28).

/** Epoch ms `minutes` after `now`, e.g. when an alarm should next fire. */
export function minutesFromNow(minutes: number, now: number = Date.now()): number {
  return now + minutes * MS_PER_MINUTE;
}

/** Whole minutes from `now` until an ISO time, rounded; 0 once it has passed. */
export function minutesUntil(iso: string, now: number = Date.now()): number {
  return Math.max(0, Math.round((new Date(iso).getTime() - now) / MS_PER_MINUTE));
}

/** Whole years between a `yyyy-MM-dd` birth date and `now`, or null when unknown. */
export function ageInYears(dateOfBirth: string | null, now: number): number | null {
  const match = dateOfBirth ? /^(\d{4})-(\d{2})-(\d{2})/.exec(dateOfBirth) : null;
  if (!match) return null;
  const today = new Date(now);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const hadBirthday =
    today.getUTCMonth() + 1 > month || (today.getUTCMonth() + 1 === month && today.getUTCDate() >= day);
  return today.getUTCFullYear() - year - (hadBirthday ? 0 : 1);
}

/** The stored shape of every admission date: the legacy's `GREG_FMT`. */
const STORED_DATE_FORMAT = 'DD/MM/YYYY';

/** A picked day as the admission obs store it, device-local. */
export function formatStoredDate(date: Date): string {
  return dayjs(date).format(STORED_DATE_FORMAT);
}

/**
 * A picked time as the admission obs store it: 24-hour `HH:mm` and one trailing
 * space. The legacy picker's empty am/pm leaves that space; never trim it.
 */
export function formatStoredTime(date: Date): string {
  return `${dayjs(date).format('HH:mm')} `;
}

/**
 * A stored `dd/MM/yyyy` as a local Date, or null. Strict, as the legacy's
 * non-lenient parse: '31/02/2026' is null, not 3 March.
 */
export function parseStoredDate(stored: string): Date | null {
  const parsed = dayjs(stored, STORED_DATE_FORMAT, true);
  return parsed.isValid() ? parsed.toDate() : null;
}

/** The legacy's three patterns, in its order. */
const STORED_DATE_TIME_FORMATS = ['DD/MM/YYYY hh:mm A', 'DD/MM/YYYY HH:mm', 'DD/MM/YYYY hh:mm'];

/**
 * A stored date and time as one local Date, or null when either is empty or
 * will not read. Both are trimmed first, so the time's trailing space is fine.
 */
export function parseStoredDateTime(date: string, time: string): Date | null {
  if (date === '' || time === '') return null;
  const parsed = dayjs(`${date.trim()} ${time.trim()}`, STORED_DATE_TIME_FORMATS, true);
  return parsed.isValid() ? parsed.toDate() : null;
}

/**
 * EDD = LMP + 280 days, as the legacy's `GregorianDateUtils.eddFromLmp`: read,
 * added and written in UTC, so the day never shifts. '' when the LMP will not read.
 */
export function eddFromLmp(lmp: string): string {
  const parsed = dayjs.utc(lmp, STORED_DATE_FORMAT, true);
  return parsed.isValid() ? parsed.add(280, 'day').format(STORED_DATE_FORMAT) : '';
}

/** True when a stored date is a later day than today. Unreadable is false, as the legacy. */
export function isAfterToday(stored: string): boolean {
  const parsed = parseStoredDate(stored);
  return parsed !== null && dayjs(parsed).isAfter(dayjs(), 'day');
}

/** Local midnight, `days` days before today: the admission date's floor. */
export function startOfDayDaysAgo(days: number): Date {
  return dayjs().subtract(days, 'day').startOf('day').toDate();
}

/** This instant minus `hours`: the active-labour window's floor. */
export function hoursAgo(hours: number): Date {
  return dayjs().subtract(hours, 'hour').toDate();
}

/** This instant minus `weeks` calendar weeks, time of day kept: the LMP floor. */
export function weeksAgo(weeks: number): Date {
  return dayjs().subtract(weeks, 'week').toDate();
}

/**
 * The UTC day `years` years before now, as `yyyy-MM-dd`. The legacy's birth
 * date from a typed age (`PatientPersonalInfoFragment.java:450-464`, `:559-562`).
 */
export function utcDateYearsAgo(years: number): string {
  return dayjs().subtract(years, 'year').utc().format('YYYY-MM-DD');
}
