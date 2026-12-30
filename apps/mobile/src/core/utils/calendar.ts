/**
 * Calendar helpers — Gregorian (India) + Bikram Sambat (Nepal).
 * Per project_deployment_variants — Nepal deployment uses BS for capture + display;
 * server stores canonical Gregorian.
 */
import dayjs from 'dayjs';
import NepaliDate from 'nepali-date-converter';

import { clientConfig } from '@/core/config/clients';
import { i18n } from '@/core/i18n';
import { parseStoredDate } from '@/core/utils/datetime';

export type CalendarSystem = 'AD' | 'BS';

export const isNepalDeployment = (): boolean => clientConfig.countryCode === 'NP';
export const isBsDefault = (): boolean => clientConfig.calendar === 'BS';

/** Format a Gregorian Date for display in the deployment's preferred calendar. */
export const formatDate = (date: Date | string, system?: CalendarSystem): string => {
  const sys = system ?? (isBsDefault() ? 'BS' : 'AD');
  const ad = dayjs(date);
  if (sys === 'BS') {
    const bs = new NepaliDate(ad.toDate());
    return bs.format('DD MMMM YYYY');
  }
  return ad.format('DD MMM YYYY');
};

/**
 * "09:30 AM": the clock time for display; Figma writes the day period in capitals. Two-digit hour asked for since
 * 2026-12-29 (the delivery summary's "02:45 PM", Figma 1:8339), but the phone's formatter ignores it and prints
 * "9:30 AM"; kept so for now (LABOUR_OPEN_POINTS Q1). The Timeline cards and the capture title use it too.
 */
export const formatClockTime = (date: Date | string): string =>
  new Date(date).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }).toUpperCase();

/** "21:05": the 24-hour clock time for display (a Date, a date text, or epoch ms). */
export const format24HourTime = (date: Date | string | number): string => dayjs(date).format('HH:mm');

/** A BS day (month 0-based, as `NepaliDate`) as the Gregorian JS Date at local midnight. Throws outside the library's range. */
export const bsToAd = (year: number, month: number, day: number): Date => new NepaliDate(year, month, day).toJsDate();

/** Convert a BS date string ("YYYY-MM-DD") to a JS Date in Gregorian. */
export const bsStringToAd = (bsString: string): Date => {
  const [y, m, d] = bsString.split('-').map(Number);
  return bsToAd(y, m - 1, d);
};

/** The BS year and 0-based month that hold a Gregorian date. */
export const bsMonthOf = (date: Date): { year: number; month: number } => {
  const bs = new NepaliDate(date);
  return { year: bs.getYear(), month: bs.getMonth() };
};

const MAX_BS_MONTH_DAYS = 32;

/** Days in a month of either calendar (month 0-based). A BS month outside the library's range throws. */
export const daysInMonth = (system: CalendarSystem, year: number, month: number): number => {
  if (system === 'AD') return dayjs(new Date(year, month, 1)).daysInMonth();
  // NepaliDate rolls an overflowing day into the next month, so count until the month changes.
  let count = 0;
  while (count < MAX_BS_MONTH_DAYS && new NepaliDate(year, month, count + 1).getMonth() === month) count += 1;
  return count;
};

// Translation keys of the month names, in calendar order (index = 0-based month).
const AD_MONTH_KEYS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'] as const;
const BS_MONTH_KEYS = ['baisakh', 'jestha', 'asar', 'shrawan', 'bhadra', 'aswin', 'kartik', 'mangsir', 'poush', 'magh', 'falgun', 'chaitra'] as const;

/**
 * A date picker's month title, "December 2026" / "Mangsir 2083", with the month name from the translations (en.json
 * `common.calendar.monthsAd` / `monthsBs`). A BS month outside the library's range throws, as `NepaliDate` does.
 */
export const formatMonthTitle = (system: CalendarSystem, year: number, month: number): string => {
  if (system === 'BS') bsToAd(year, month, 1);
  const key = system === 'BS' ? `common.calendar.monthsBs.${BS_MONTH_KEYS[month]}` : `common.calendar.monthsAd.${AD_MONTH_KEYS[month]}`;
  return i18n.t('common.calendar.monthTitle', { month: i18n.t(key), year: String(year).padStart(4, '0') });
};

/** A form field's date text. */
const FIELD_DATE_FORMAT = 'DD-MM-YY';

/** A stored `dd/MM/yyyy` as a form field shows it; '' when it will not read. */
export const formatFieldDate = (stored: string): string => {
  const parsed = parseStoredDate(stored);
  return parsed ? dayjs(parsed).format(FIELD_DATE_FORMAT) : '';
};
