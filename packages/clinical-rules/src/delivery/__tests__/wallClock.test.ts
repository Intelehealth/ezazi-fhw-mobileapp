import { describe, it, expect } from 'vitest';
import { parseWallMinutes, wallMinutesOfNow } from '../../time/wallClock';

const MIN = (y: number, mo: number, d: number, h: number, mi: number) => Date.UTC(y, mo - 1, d, h, mi) / 60000;

describe('parseWallMinutes (NepaliDateUtils.parseGregDateTime, non-lenient)', () => {
  it('reads dd/MM/yyyy with HH:mm, hh:mm a and hh:mm', () => {
    expect(parseWallMinutes('09/12/2026', '15:20')).toBe(MIN(2026, 12, 9, 15, 20));
    expect(parseWallMinutes('09/12/2026', '03:20 PM')).toBe(MIN(2026, 12, 9, 15, 20));
    expect(parseWallMinutes('09/12/2026', '12:05 AM')).toBe(MIN(2026, 12, 9, 0, 5));
    expect(parseWallMinutes('09/12/2026', '12:05 PM')).toBe(MIN(2026, 12, 9, 12, 5));
    expect(parseWallMinutes('9/12/2026', '0:00')).toBe(MIN(2026, 12, 9, 0, 0));
  });
  it('rejects impossible dates and times instead of rolling over', () => {
    expect(parseWallMinutes('30/02/2026', '10:00')).toBeNull();
    expect(parseWallMinutes('09/13/2026', '10:00')).toBeNull();
    expect(parseWallMinutes('09/12/2026', '24:00')).toBeNull();
    expect(parseWallMinutes('09/12/2026', '10:60')).toBeNull();
    expect(parseWallMinutes('09/12/2026', '13:00 PM')).toBeNull();
    expect(parseWallMinutes('09/12/2026', '00:30 AM')).toBeNull();
  });
  it('rejects empty, missing and badly shaped input', () => {
    expect(parseWallMinutes('', '10:00')).toBeNull();
    expect(parseWallMinutes('09/12/2026', null)).toBeNull();
    expect(parseWallMinutes(undefined, undefined)).toBeNull();
    expect(parseWallMinutes('2026-12-09', '10:00')).toBeNull();
    expect(parseWallMinutes('09/12/26', '10:00')).toBeNull();
    expect(parseWallMinutes('09/12/2026', '10')).toBeNull();
  });
  it('accepts a leap day and rejects it in a common year', () => {
    expect(parseWallMinutes('29/02/2028', '10:00')).toBe(MIN(2028, 2, 29, 10, 0));
    expect(parseWallMinutes('29/02/2027', '10:00')).toBeNull();
  });
  it("trims stored text as Java's trim: spaces, tabs and line breaks go, a no-break space stays (and fails)", () => {
    expect(parseWallMinutes(' 09/12/2026\t', '\n15:20 ')).toBe(MIN(2026, 12, 9, 15, 20));
    expect(parseWallMinutes('09/12/2026', ' 03:20 PM ')).toBe(MIN(2026, 12, 9, 15, 20));
    expect(parseWallMinutes(' 09/12/2026', '15:20')).toBeNull();
    expect(parseWallMinutes('09/12/2026', '15:20 ')).toBeNull();
  });
});

describe('wallMinutesOfNow', () => {
  it('drops the seconds and applies the device offset', () => {
    const now = Date.UTC(2026, 11, 9, 10, 30, 59);
    expect(wallMinutesOfNow(now, 345)).toBe(MIN(2026, 12, 9, 16, 15));
    expect(wallMinutesOfNow(now, 330)).toBe(MIN(2026, 12, 9, 16, 0));
    expect(wallMinutesOfNow(now, 0)).toBe(MIN(2026, 12, 9, 10, 30));
  });
});
