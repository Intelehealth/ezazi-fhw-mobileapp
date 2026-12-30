import { i18n } from '@/core/i18n';

import {
  bsMonthOf,
  bsStringToAd,
  bsToAd,
  daysInMonth,
  format24HourTime,
  formatClockTime,
  formatDate,
  formatFieldDate,
  formatMonthTitle,
} from '../calendar';

describe('formatFieldDate', () => {
  it.each([
    ['05/01/2026', '05-01-26'],
    ['31/12/1999', '31-12-99'],
  ])('shows %p as %p', (stored, shown) => {
    expect(formatFieldDate(stored)).toBe(shown);
  });

  it.each(['', '31/02/2026'])('shows nothing for %p', (stored) => {
    expect(formatFieldDate(stored)).toBe('');
  });
});

describe('formatDate', () => {
  it('writes a Gregorian date as day, short month and year', () => {
    expect(formatDate(new Date(2026, 9, 27, 21, 5), 'AD')).toBe('27 Oct 2026');
  });
});

describe('formatClockTime / format24HourTime', () => {
  it('writes the clock time with the day period in capitals, as Figma does', () => {
    const text = formatClockTime(new Date(2026, 9, 27, 21, 5));

    expect(text).toBe(text.toUpperCase());
    expect(text).toMatch(/09:05/);
  });

  it('writes a two-digit hour, as the delivery summary in Figma ("02:45 PM")', () => {
    expect(formatClockTime(new Date(2026, 9, 27, 14, 45))).toMatch(/^02:45\s?PM$/);
    expect(formatClockTime(new Date(2026, 9, 27, 9, 30))).toMatch(/^09:30\s?AM$/);
  });

  it('writes the 24-hour clock time', () => {
    expect(format24HourTime(new Date(2026, 9, 27, 21, 5))).toBe('21:05');
  });

  it('takes epoch ms too (the time picker opens on nowMs())', () => {
    expect(format24HourTime(new Date(2026, 9, 27, 7, 9).getTime())).toBe('07:09');
  });
});

describe('BS conversion', () => {
  it('converts a BS day to its Gregorian day at local midnight, by parts or by text', () => {
    expect(bsToAd(2083, 7, 1)).toEqual(new Date(2026, 10, 17));
    expect(bsStringToAd('2083-08-01')).toEqual(new Date(2026, 10, 17));
  });

  it('finds the BS month of a Gregorian day', () => {
    expect(bsMonthOf(new Date(2026, 11, 9))).toEqual({ year: 2083, month: 7 });
    expect(bsMonthOf(new Date(2026, 11, 16))).toEqual({ year: 2083, month: 8 });
  });

  it('throws for a BS month outside the library range', () => {
    expect(() => bsToAd(2500, 0, 1)).toThrow();
  });
});

describe('daysInMonth', () => {
  it('counts Gregorian months, leap February included', () => {
    expect(daysInMonth('AD', 2026, 11)).toBe(31);
    expect(daysInMonth('AD', 2028, 1)).toBe(29);
    expect(daysInMonth('AD', 2027, 1)).toBe(28);
  });

  it('counts BS months from the library (Mangsir 2083 has 29 days)', () => {
    expect(daysInMonth('BS', 2083, 7)).toBe(29);
  });
});

describe('formatMonthTitle', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('writes the English month and year, as the picker did with dayjs and nepali-date-converter', () => {
    void i18n.changeLanguage('en');
    expect(formatMonthTitle('AD', 2026, 11)).toBe('December 2026');
    expect(formatMonthTitle('AD', 2027, 0)).toBe('January 2027');
    expect(formatMonthTitle('BS', 2083, 7)).toBe('Mangsir 2083');
    expect(formatMonthTitle('BS', 2083, 0)).toBe('Baisakh 2083');
    expect(formatMonthTitle('BS', 2083, 11)).toBe('Chaitra 2083');
  });

  it('reads the month names from the translations (Hindi and Nepali fall back to English until translated)', () => {
    void i18n.changeLanguage('ne');
    expect(formatMonthTitle('AD', 2026, 11)).toBe('December 2026');
    expect(formatMonthTitle('BS', 2083, 7)).toBe('Mangsir 2083');
  });

  it('throws for a BS month outside the library range (the grid shows no title then)', () => {
    expect(() => formatMonthTitle('BS', 2500, 0)).toThrow();
  });
});
