import {
  ageInYears,
  eddFromLmp,
  epochToIso,
  formatStoredDate,
  formatStoredTime,
  hoursAgo,
  isAfterToday,
  isoDayOf,
  isoDayToStored,
  localIsoTimestamp,
  minutesFromNow,
  minutesUntil,
  nowMs,
  parseStoredDate,
  parseStoredDateTime,
  shiftIsoDay,
  startOfDayDaysAgo,
  storedDayToIso,
  utcDateYearsAgo,
  utcIsoTimestamp,
  utcTimestampToIso,
  weeksAgo,
} from '../datetime';

/**
 * Pins the wire format. The server parses these with Java's
 * `yyyy-MM-dd'T'HH:mm:ss.SSSZ`, so a drift here is not a cosmetic change —
 * it is a value the backend may reject or misread.
 */

describe('localIsoTimestamp', () => {
  it('matches the Java pattern, offset without a colon', () => {
    // `+05:30` would be dayjs's Z; Java's Z is `+0530`.
    expect(localIsoTimestamp()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}[+-]\d{4}$/);
  });

  it('is local time, not UTC', () => {
    // toISOString() is UTC; anywhere off GMT these must differ.
    const now = new Date();
    const [, hours, minutes] = /T(\d{2}):(\d{2})/.exec(localIsoTimestamp()) ?? [];

    expect(Number(hours)).toBe(now.getHours());
    expect(Number(minutes)).toBe(now.getMinutes());
  });

  it('pads milliseconds to three digits', () => {
    // A 2-digit millisecond field shifts every later character.
    const [, ms] = /\.(\d+)[+-]/.exec(localIsoTimestamp()) ?? [];

    expect(ms).toHaveLength(3);
  });
});

/**
 * A SEPARATE pattern from the local one. The legacy writes its UTC clock with
 * `AppConstants.UTC_FORMAT = "yyyy-MM-dd HH:mm:ss"`, and the pull returns that
 * shape too — so this had no test and drifted to the local ISO shape unnoticed.
 */
describe('utcIsoTimestamp', () => {
  it('matches the Java UTC pattern — space separator, no millis, no offset', () => {
    expect(utcIsoTimestamp()).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('is NOT the local shape — the two formats are different on purpose', () => {
    expect(utcIsoTimestamp()).not.toContain('T');
    expect(utcIsoTimestamp()).not.toMatch(/[+-]\d{4}$/);
  });

  it('sorts correctly against the shape the pull sends', () => {
    // created_date is TEXT, compared lexicographically. ' ' (0x20) sorts below
    // 'T' (0x54), so a mixed column puts every local row above every pulled one.
    const pulled = '2026-10-09 12:17:43';
    expect([utcIsoTimestamp(), pulled].sort()).toEqual([pulled, utcIsoTimestamp()]);
  });

  it('formats a given instant instead of now when one is passed', () => {
    expect(utcIsoTimestamp(Date.UTC(2026, 9, 23, 7, 5, 9))).toBe('2026-10-23 07:05:09');
    expect(localIsoTimestamp(Date.UTC(2026, 9, 23, 7, 5, 9))).toMatch(/^2026-10-2\d/);
  });

  it('is UTC, not local time', () => {
    const now = new Date();
    const [, hours] = /\d{4}-\d{2}-\d{2} (\d{2}):/.exec(utcIsoTimestamp()) ?? [];

    expect(Number(hours)).toBe(now.getUTCHours());
  });
});

describe('formatStoredDate', () => {
  it('writes dd/MM/yyyy with a two-digit day and month', () => {
    expect(formatStoredDate(new Date(2026, 0, 5))).toBe('05/01/2026');
  });

  it('uses the local day, not the UTC one', () => {
    expect(formatStoredDate(new Date(2026, 0, 1, 0, 30))).toBe('01/01/2026');
  });
});

describe('formatStoredTime', () => {
  it('writes two-digit 24-hour time with one trailing space', () => {
    expect(formatStoredTime(new Date(2026, 0, 5, 9, 5))).toBe('09:05 ');
  });

  it('never writes a 12-hour time', () => {
    expect(formatStoredTime(new Date(2026, 0, 5, 21, 30))).toBe('21:30 ');
  });
});

describe('parseStoredDate', () => {
  it('reads dd/MM/yyyy as local midnight', () => {
    expect(parseStoredDate('05/01/2026')).toEqual(new Date(2026, 0, 5));
  });

  it.each(['', '31/02/2026', '2026-01-05', '5/1/2026', 'not a date'])(
    'gives null for %p',
    (stored) => {
      expect(parseStoredDate(stored)).toBeNull();
    },
  );
});

describe('parseStoredDateTime', () => {
  it('reads a stored date and a stored time with its trailing space', () => {
    expect(parseStoredDateTime('05/01/2026', '09:05 ')).toEqual(new Date(2026, 0, 5, 9, 5));
  });

  it('reads a 24-hour time', () => {
    expect(parseStoredDateTime('05/01/2026', '21:30 ')).toEqual(new Date(2026, 0, 5, 21, 30));
  });

  it('reads a 12-hour time with AM/PM, the first legacy pattern', () => {
    expect(parseStoredDateTime('05/01/2026', '09:05 PM')).toEqual(new Date(2026, 0, 5, 21, 5));
  });

  it.each([
    ['', '09:05 '],
    ['05/01/2026', ''],
    ['31/02/2026', '09:05 '],
    ['05/01/2026', '25:00 '],
  ])('gives null for %p + %p', (date, time) => {
    expect(parseStoredDateTime(date, time)).toBeNull();
  });
});

describe('eddFromLmp', () => {
  it('adds 280 days', () => {
    expect(eddFromLmp('01/01/2026')).toBe('08/10/2026');
  });

  it('counts 29 February in a leap year', () => {
    expect(eddFromLmp('01/06/2027')).toBe('07/03/2028');
  });

  it.each(['', '31/02/2026', 'not a date'])('gives an empty string for %p', (lmp) => {
    expect(eddFromLmp(lmp)).toBe('');
  });
});

describe('isAfterToday', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 13, 10, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('is true for tomorrow', () => {
    expect(isAfterToday('14/12/2026')).toBe(true);
  });

  it.each(['13/12/2026', '12/12/2026'])('is false for %p (today or earlier)', (stored) => {
    expect(isAfterToday(stored)).toBe(false);
  });

  it('compares days, not instants: late tonight, today is still not after today', () => {
    jest.setSystemTime(new Date(2026, 11, 13, 23, 59, 59));

    expect(isAfterToday('13/12/2026')).toBe(false);
    expect(isAfterToday('14/12/2026')).toBe(true);
  });

  it.each(['', '31/02/2026'])('is false for %p, which will not read', (stored) => {
    expect(isAfterToday(stored)).toBe(false);
  });
});

describe('startOfDayDaysAgo', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives midnight ten days ago', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 13, 10, 0));

    expect(startOfDayDaysAgo(10)).toEqual(new Date(2026, 11, 3));
  });

  it('crosses a month end', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 2, 5, 15, 45));

    expect(startOfDayDaysAgo(10)).toEqual(new Date(2026, 1, 23));
  });
});

describe('hoursAgo', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives the instant fifteen hours ago, across midnight', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 13, 10, 0));

    expect(hoursAgo(15)).toEqual(new Date(2026, 11, 12, 19, 0));
  });
});

describe('weeksAgo', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives the same time of day 44 weeks ago', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 13, 10, 0));

    expect(weeksAgo(44)).toEqual(new Date(2026, 1, 8, 10, 0));
  });
});

describe('utcDateYearsAgo', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives the UTC day, as the legacy age field writes it', () => {
    // 01:30 on 17 December in India is still the 16th in UTC.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-16T20:00:00.000Z'));

    expect(utcDateYearsAgo(25)).toBe('2001-12-16');
  });
});
describe('utcTimestampToIso / epochToIso', () => {
  it('reads a stored UTC time as ISO, and nothing for unreadable text', () => {
    expect(utcTimestampToIso('2026-10-23 07:05:09')).toBe('2026-10-23T07:05:09.000Z');
    expect(utcTimestampToIso('')).toBeNull();
    expect(utcTimestampToIso(null)).toBeNull();
    expect(utcTimestampToIso('2026-02-30 00:00:00')).toBeNull();
  });

  it('writes epoch ms as ISO in UTC', () => {
    expect(epochToIso(Date.UTC(2026, 9, 23, 7, 5, 9))).toBe('2026-10-23T07:05:09.000Z');
  });
});

describe('minutesUntil / minutesFromNow', () => {
  const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);

  it('adds whole minutes to a time', () => {
    expect(minutesFromNow(15, NOW)).toBe(Date.UTC(2026, 9, 23, 10, 15, 0));
  });

  it('counts whole minutes to a later time, and 0 once it has passed', () => {
    expect(minutesUntil('2026-10-23T10:30:20.000Z', NOW)).toBe(30);
    expect(minutesUntil('2026-10-23T09:00:00.000Z', NOW)).toBe(0);
  });
});

describe('ageInYears', () => {
  const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);

  it('counts whole years from the birth date', () => {
    expect(ageInYears('1998-04-12', NOW)).toBe(28);
    expect(ageInYears('1998-12-31', NOW)).toBe(27);
    expect(ageInYears(null, NOW)).toBeNull();
  });
});

describe('nowMs', () => {
  it('is the current epoch ms, so every "now" follows the one clock (and jest fake timers)', () => {
    jest.useFakeTimers({ now: Date.UTC(2026, 10, 18, 9, 30, 0) });
    expect(nowMs()).toBe(Date.UTC(2026, 10, 18, 9, 30, 0));
    jest.useRealTimers();
  });
});


describe('calendar days as text', () => {
  it('turns the picker day into the stored dd/MM/yyyy and back', () => {
    expect(isoDayToStored('2026-12-09')).toBe('09/12/2026');
    expect(storedDayToIso('09/12/2026')).toBe('2026-12-09');
    expect(storedDayToIso('9/1/2026')).toBe('2026-01-09');
  });

  it('refuses text that is not a day', () => {
    expect(isoDayToStored(null)).toBeNull();
    expect(isoDayToStored('09/12/2026')).toBeNull();
    expect(storedDayToIso('2026-12-09')).toBeNull();
    expect(storedDayToIso('')).toBeNull();
  });

  it('names the device calendar day of a moment', () => {
    expect(isoDayOf(new Date(2026, 11, 9, 23, 59).getTime())).toBe('2026-12-09');
    expect(isoDayOf(new Date(2026, 0, 1, 0, 0).getTime())).toBe('2026-01-01');
  });

  it('moves a day by days, weeks, months and years across month and year ends', () => {
    expect(shiftIsoDay('2026-12-31', 1, 'days')).toBe('2027-01-01');
    expect(shiftIsoDay('2026-03-01', -1, 'days')).toBe('2026-02-28');
    expect(shiftIsoDay('2026-12-09', -2, 'weeks')).toBe('2026-11-25');
    expect(shiftIsoDay('2026-12-09', 1, 'months')).toBe('2027-01-09');
    expect(shiftIsoDay('2026-12-09', -1, 'years')).toBe('2025-12-09');
    expect(shiftIsoDay('nonsense', 1, 'days')).toBeNull();
  });
});
