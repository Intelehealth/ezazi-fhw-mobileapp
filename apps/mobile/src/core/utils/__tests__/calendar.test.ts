import { format24HourTime, formatClockTime, formatDate, formatFieldDate } from '../calendar';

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
    expect(text).toMatch(/9:05/);
  });

  it('writes the 24-hour clock time', () => {
    expect(format24HourTime(new Date(2026, 9, 27, 21, 5))).toBe('21:05');
  });
});
