import { clampDateLimits, resolveDateLimit } from '../dateLimits';

const NOW = new Date(2026, 11, 9, 14, 30).getTime(); // 9 Dec 2026, local
const NO_SOURCES = { activeLabourDiagnosed: null, deliveryDate: null };

describe('resolveDateLimit', () => {
  it('has no limit when none is configured', () => {
    expect(resolveDateLimit(undefined, NOW, NO_SOURCES)).toBeNull();
  });

  it('reads { value: 0, unit: days } as today (the delivery date\'s latest day)', () => {
    expect(resolveDateLimit({ value: 0, unit: 'days' }, NOW, NO_SOURCES)).toBe('2026-12-09');
  });

  it('moves from today by days, weeks, months and years', () => {
    expect(resolveDateLimit({ value: -10, unit: 'days' }, NOW, NO_SOURCES)).toBe('2026-11-29');
    expect(resolveDateLimit({ value: -2, unit: 'weeks' }, NOW, NO_SOURCES)).toBe('2026-11-25');
    expect(resolveDateLimit({ value: 1, unit: 'months' }, NOW, NO_SOURCES)).toBe('2027-01-09');
    expect(resolveDateLimit({ value: -1, unit: 'years' }, NOW, NO_SOURCES)).toBe('2025-12-09');
  });

  it('reads the visit\'s active-labour day as the delivery date\'s earliest day', () => {
    const limit = { field: 'visitDetails.labourDetails.activeLabourDate' };
    expect(resolveDateLimit(limit, NOW, { ...NO_SOURCES, activeLabourDiagnosed: '08/12/2026 21:30' })).toBe('2026-12-08');
    expect(resolveDateLimit(limit, NOW, { ...NO_SOURCES, activeLabourDiagnosed: '8/12/2026' })).toBe('2026-12-08');
  });

  it('has no limit when the active-labour time is missing or unreadable (the package skips that check too)', () => {
    const limit = { field: 'visitDetails.labourDetails.activeLabourDate' };
    expect(resolveDateLimit(limit, NOW, NO_SOURCES)).toBeNull();
    expect(resolveDateLimit(limit, NOW, { ...NO_SOURCES, activeLabourDiagnosed: 'not a date' })).toBeNull();
  });

  it('reads the placenta date\'s earliest day from the delivery date the nurse picked', () => {
    const limit = { field: 'stage3.deliveryDetails.deliveryDate' };
    expect(resolveDateLimit(limit, NOW, { ...NO_SOURCES, deliveryDate: '2026-12-08' })).toBe('2026-12-08');
    expect(resolveDateLimit(limit, NOW, NO_SOURCES)).toBeNull();
  });

  it('moves a referenced day, and ignores a field it cannot read or a unit finer than a day', () => {
    expect(resolveDateLimit({ field: 'stage3.deliveryDetails.deliveryDate', value: 1, unit: 'days' }, NOW, { ...NO_SOURCES, deliveryDate: '2026-12-31' })).toBe('2027-01-01');
    expect(resolveDateLimit({ field: 'visitDetails.obstetricHistory.edd' }, NOW, NO_SOURCES)).toBeNull();
    expect(resolveDateLimit({ value: -30, unit: 'minutes' }, NOW, NO_SOURCES)).toBe('2026-12-09');
  });
});

describe('clampDateLimits', () => {
  const TODAY = '2026-12-09';
  it('never makes the latest day earlier than today (maxDate "-1 days" would lock out a valid day)', () => {
    expect(clampDateLimits({ minDate: null, maxDate: '2026-12-08' }, TODAY, null).maxDate).toBe(TODAY);
    expect(clampDateLimits({ minDate: null, maxDate: '2026-12-20' }, TODAY, null).maxDate).toBe('2026-12-20');
    expect(clampDateLimits({ minDate: null, maxDate: null }, TODAY, null).maxDate).toBeNull();
  });

  it('never makes the earliest day later than the earliest day Save accepts, and has none without one', () => {
    expect(clampDateLimits({ minDate: '2026-12-09', maxDate: null }, TODAY, '2026-12-05').minDate).toBe('2026-12-05');
    expect(clampDateLimits({ minDate: '2026-12-01', maxDate: null }, TODAY, '2026-12-05').minDate).toBe('2026-12-01');
    expect(clampDateLimits({ minDate: '2026-12-09', maxDate: null }, TODAY, null).minDate).toBeNull();
  });
});
