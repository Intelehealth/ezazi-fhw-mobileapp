import { buildMonthGrid, fromIso, isIsoDate, monthHasEnabledDay, monthOf, openingMonth, shiftMonth, toIso } from '../calendarGrid';

const cellsOf = (grid: ReturnType<typeof buildMonthGrid>) => grid.weeks.flat().filter((cell) => cell !== null);

describe('calendarGrid, AD', () => {
  const december = { system: 'AD', year: 2026, month: 11 } as const;

  it('lays December 2026 out Sunday first: 1 December is a Tuesday, 31 days, whole weeks', () => {
    const grid = buildMonthGrid(december);
    expect(grid.title).toBe('December 2026');
    expect(grid.weeks.every((week) => week.length === 7)).toBe(true);
    expect(grid.weeks[0].slice(0, 2)).toEqual([null, null]);
    expect(grid.weeks[0][2]).toEqual({ iso: '2026-12-01', day: 1, disabled: false });
    expect(cellsOf(grid)).toHaveLength(31);
    expect(cellsOf(grid)[30]).toEqual({ iso: '2026-12-31', day: 31, disabled: false });
  });

  it('handles a leap February', () => {
    expect(cellsOf(buildMonthGrid({ system: 'AD', year: 2028, month: 1 }))).toHaveLength(29);
    expect(cellsOf(buildMonthGrid({ system: 'AD', year: 2027, month: 1 }))).toHaveLength(28);
  });

  it('disables days outside minDate and maxDate, both ends inclusive', () => {
    const cells = cellsOf(buildMonthGrid(december, { minDate: '2026-12-05', maxDate: '2026-12-09' }));
    const enabled = cells.filter((cell) => !cell!.disabled).map((cell) => cell!.iso);
    expect(enabled).toEqual(['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']);
  });
});

describe('calendarGrid, BS', () => {
  it('knows Mangsir 2083 starts on 17 November 2026 (Tuesday) and has 29 days', () => {
    const mangsir = monthOf('2026-12-09', 'BS');
    expect(mangsir).toEqual({ system: 'BS', year: 2083, month: 7 });
    const grid = buildMonthGrid(mangsir);
    const cells = cellsOf(grid);
    expect(cells).toHaveLength(29);
    expect(cells[0]).toEqual({ iso: '2026-11-17', day: 1, disabled: false });
    expect(cells[28]).toEqual({ iso: '2026-12-15', day: 29, disabled: false });
    expect(grid.weeks[0][2]?.day).toBe(1);
    expect(grid.title).toBe('Mangsir 2083');
  });

  it('applies the Gregorian limits to BS days', () => {
    const cells = cellsOf(buildMonthGrid(monthOf('2026-12-09', 'BS'), { maxDate: '2026-12-09' }));
    expect(cells.find((cell) => cell!.iso === '2026-12-09')!.disabled).toBe(false);
    expect(cells.find((cell) => cell!.iso === '2026-12-10')!.disabled).toBe(true);
  });

  it('gives an empty grid, never a throw, for a month the library cannot draw', () => {
    expect(() => buildMonthGrid({ system: 'BS', year: 2500, month: 0 })).not.toThrow();
    expect(buildMonthGrid({ system: 'BS', year: 2500, month: 0 }).weeks).toEqual([]);
    expect(buildMonthGrid({ system: 'BS', year: 2500, month: 0 }).title).toBe('');
  });

  it('titles every BS month with its English name, as nepali-date-converter wrote them', () => {
    const names = Array.from({ length: 12 }, (_, month) => buildMonthGrid({ system: 'BS', year: 2083, month }).title);
    expect(names).toEqual([
      'Baisakh 2083', 'Jestha 2083', 'Asar 2083', 'Shrawan 2083', 'Bhadra 2083', 'Aswin 2083',
      'Kartik 2083', 'Mangsir 2083', 'Poush 2083', 'Magh 2083', 'Falgun 2083', 'Chaitra 2083',
    ]);
  });
});

describe('shiftMonth', () => {
  it('wraps the year both ways and moves a whole year by 12', () => {
    expect(shiftMonth({ system: 'AD', year: 2026, month: 11 }, 1)).toEqual({ system: 'AD', year: 2027, month: 0 });
    expect(shiftMonth({ system: 'AD', year: 2026, month: 0 }, -1)).toEqual({ system: 'AD', year: 2025, month: 11 });
    expect(shiftMonth({ system: 'BS', year: 2083, month: 4 }, 12)).toEqual({ system: 'BS', year: 2084, month: 4 });
    expect(shiftMonth({ system: 'BS', year: 2083, month: 4 }, -12)).toEqual({ system: 'BS', year: 2082, month: 4 });
  });
});

describe('monthHasEnabledDay and openingMonth', () => {
  const limits = { minDate: '2026-12-05', maxDate: '2026-12-20' };

  it('stops the arrows at the limits', () => {
    expect(monthHasEnabledDay({ system: 'AD', year: 2026, month: 11 }, limits)).toBe(true);
    expect(monthHasEnabledDay({ system: 'AD', year: 2026, month: 10 }, limits)).toBe(false);
    expect(monthHasEnabledDay({ system: 'AD', year: 2027, month: 0 }, limits)).toBe(false);
  });

  it('opens on the value, else today, clamped into the limits', () => {
    expect(openingMonth('2026-12-09', '2027-03-01', 'AD', {})).toEqual({ system: 'AD', year: 2026, month: 11 });
    expect(openingMonth(null, '2027-03-01', 'AD', {})).toEqual({ system: 'AD', year: 2027, month: 2 });
    expect(openingMonth(null, '2027-03-01', 'AD', limits)).toEqual({ system: 'AD', year: 2026, month: 11 });
    expect(openingMonth('2020-01-01', '2026-12-09', 'AD', limits)).toEqual({ system: 'AD', year: 2026, month: 11 });
    expect(openingMonth('garbage', '2026-12-09', 'AD', {})).toEqual({ system: 'AD', year: 2026, month: 11 });
  });
});

describe('iso helpers', () => {
  it('round-trips a date in local time (no UTC day shift)', () => {
    expect(toIso(fromIso('2026-12-01'))).toBe('2026-12-01');
    expect(fromIso('2026-12-01').getDate()).toBe(1);
    expect(isIsoDate('2026-12-01')).toBe(true);
    expect(isIsoDate('01/12/2026')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
});
