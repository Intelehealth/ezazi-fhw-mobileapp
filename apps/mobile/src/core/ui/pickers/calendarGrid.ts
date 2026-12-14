/**
 * Month grids for the date picker, in AD or BS. Pure: no React, no clock.
 * Every date is a Gregorian ISO string `YYYY-MM-DD` (the domain value); a BS month is only how its days are laid out.
 * The library's BS range ends near 2100; a month it cannot draw gives an empty grid, never a throw.
 */
import dayjs from 'dayjs';
import NepaliDate from 'nepali-date-converter';

import type { CalendarSystem } from '@/core/utils/calendar';

export interface CalendarMonth {
  system: CalendarSystem;
  year: number;
  /** 0-based, like JS dates and `NepaliDate`. */
  month: number;
}

export interface DayCell {
  iso: string;
  day: number;
  disabled: boolean;
}

export interface MonthGrid {
  title: string;
  /** Rows of 7, Sunday first; `null` pads the first and last week. */
  weeks: (DayCell | null)[][];
}

export interface DateLimits {
  minDate?: string | null;
  maxDate?: string | null;
}

const MAX_BS_MONTH_DAYS = 32;

export const toIso = (date: Date): string => dayjs(date).format('YYYY-MM-DD');
// Local midnight: parts, never `new Date('YYYY-MM-DD')` (that is UTC and can fall on the day before).
export const fromIso = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const isIsoDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** The month that contains `iso`, in the given calendar. */
export function monthOf(iso: string, system: CalendarSystem): CalendarMonth {
  const date = fromIso(iso);
  if (system === 'BS') {
    const bs = new NepaliDate(date);
    return { system, year: bs.getYear(), month: bs.getMonth() };
  }
  return { system, year: date.getFullYear(), month: date.getMonth() };
}

/** Moves by whole months (12 = a year); both calendars have 12 months. */
export function shiftMonth(from: CalendarMonth, by: number): CalendarMonth {
  const index = from.year * 12 + from.month + by;
  return { system: from.system, year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 };
}

const firstDayOf = ({ system, year, month }: CalendarMonth): Date =>
  system === 'BS' ? new NepaliDate(year, month, 1).toJsDate() : new Date(year, month, 1);

const dayCountOf = ({ system, year, month }: CalendarMonth): number => {
  if (system === 'AD') return dayjs(new Date(year, month, 1)).daysInMonth();
  // NepaliDate rolls an overflowing day into the next month, so count until the month changes.
  let count = 0;
  while (count < MAX_BS_MONTH_DAYS && new NepaliDate(year, month, count + 1).getMonth() === month) count += 1;
  return count;
};

const isDisabled = (iso: string, { minDate, maxDate }: DateLimits): boolean =>
  (!!minDate && iso < minDate) || (!!maxDate && iso > maxDate);

export function titleOf(target: CalendarMonth): string {
  try {
    if (target.system === 'BS') return new NepaliDate(target.year, target.month, 1).format('MMMM YYYY');
    return dayjs(new Date(target.year, target.month, 1)).format('MMMM YYYY');
  } catch {
    return '';
  }
}

export function buildMonthGrid(target: CalendarMonth, limits: DateLimits = {}): MonthGrid {
  try {
    const first = firstDayOf(target);
    const days = dayCountOf(target);
    const cells: (DayCell | null)[] = Array.from({ length: first.getDay() }, () => null);
    for (let day = 0; day < days; day += 1) {
      const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + day);
      const iso = toIso(date);
      cells.push({ iso, day: day + 1, disabled: isDisabled(iso, limits) });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    const weeks = Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
    return { title: titleOf(target), weeks };
  } catch {
    return { title: '', weeks: [] };
  }
}

/** True when the month has at least one pickable day (the arrows stop at the limits). */
export function monthHasEnabledDay(target: CalendarMonth, limits: DateLimits): boolean {
  return buildMonthGrid(target, limits).weeks.some((week) => week.some((cell) => cell !== null && !cell.disabled));
}

/** The month to open on: the value, else today clamped into the limits. `todayIso` is passed in (no clock here). */
export function openingMonth(value: string | null, todayIso: string, system: CalendarSystem, { minDate, maxDate }: DateLimits): CalendarMonth {
  let iso = isIsoDate(value) ? value : todayIso;
  if (maxDate && iso > maxDate) iso = maxDate;
  if (minDate && iso < minDate) iso = minDate;
  return monthOf(iso, system);
}
