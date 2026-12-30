import { javaTrim } from '../internal/javaTrim';
import { MS_PER_MINUTE } from './utcTimestamp';

/**
 * Wall-clock times as the Stage 3 form stores them: date `dd/MM/yyyy` (Gregorian, even in Nepal), time `HH:mm`.
 * Android compares them in the device time zone (`NepaliDateUtils.parseGregDateTime`, `Calendar.getInstance()`).
 * The package has no clock and no zone, so a wall-clock time becomes "minutes since 1970 on the wall", and the
 * app supplies the device's UTC offset: `wallMinutesOfNow(now, offset)` and `parseWallMinutes` agree.
 */

const DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
// `dd/MM/yyyy hh:mm a`, `HH:mm` and `hh:mm`, tried in that order (NepaliDateUtils 91-95), English AM/PM.
const TIME = /^(\d{1,2}):(\d{2})(?: ?([AaPp][Mm]))?$/;

/** Minutes on the wall clock for a stored date and time, or null when either is not a real one (non-lenient, as Android). */
export function parseWallMinutes(date: string | null | undefined, time: string | null | undefined): number | null {
  if (!date || !time) return null; // NepaliDateUtils 85: null or empty
  // Java's trim (CLINICAL_RULES_CONVENTIONS §6): NBSP and other Unicode spaces are not stripped, as Android.
  const d = DATE.exec(javaTrim(date));
  const t = TIME.exec(javaTrim(time));
  if (!d || !t) return null;

  const [day, month, year] = [Number(d[1]), Number(d[2]), Number(d[3])];
  let hour = Number(t[1]);
  const minute = Number(t[2]);
  const meridiem = t[3]?.toUpperCase();
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (meridiem === 'PM' ? 12 : 0);
  } else if (hour > 23) {
    return null;
  }
  if (minute > 59) return null;

  const ms = Date.UTC(2000, month - 1, day, hour, minute);
  const check = new Date(ms);
  check.setUTCFullYear(year, month - 1, day);
  const exact =
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day &&
    check.getUTCHours() === hour &&
    check.getUTCMinutes() === minute;
  return exact ? check.getTime() / MS_PER_MINUTE : null;
}

/** The current minute on the wall clock (seconds dropped, as Android's `nowToMinute`). */
export function wallMinutesOfNow(now: number, utcOffsetMinutes: number): number {
  return Math.floor(now / MS_PER_MINUTE) + utcOffsetMinutes;
}
