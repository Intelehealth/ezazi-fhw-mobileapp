import { describe, expect, it } from 'vitest';
import { resolveBirthWeightBounds } from '../birthWeightBounds';
import { DELIVERY_LIMITS } from '../deliveryLimits';

describe('resolveBirthWeightBounds (admin only, no code default)', () => {
  it('nothing sent: no range and no issue', () => {
    expect(resolveBirthWeightBounds(undefined)).toEqual({ bounds: {}, issues: [] });
    expect(resolveBirthWeightBounds({})).toEqual({ bounds: {}, issues: [] });
    expect(resolveBirthWeightBounds({ min: null, max: null })).toEqual({ bounds: {}, issues: [] });
  });

  it('min only, max only, both', () => {
    expect(resolveBirthWeightBounds({ min: 300 }).bounds).toEqual({ min: 300 });
    expect(resolveBirthWeightBounds({ max: 7000 }).bounds).toEqual({ max: 7000 });
    expect(resolveBirthWeightBounds({ min: 300, max: 7000, unit: 'g' })).toEqual({ bounds: { min: 300, max: 7000 }, issues: [] });
  });

  it('a bound that is not a whole number drops only itself', () => {
    expect(resolveBirthWeightBounds({ min: 300.5, max: 7000 })).toEqual({
      bounds: { max: 7000 },
      issues: [{ kind: 'notWholeNumber', bound: 'min' }],
    });
    expect(resolveBirthWeightBounds({ min: 300, max: 7000.1 }).bounds).toEqual({ min: 300 });
  });

  it('the outer limit is 0..99999 inclusive; outside drops only that bound', () => {
    expect(DELIVERY_LIMITS.birthWeightOuterGrams).toEqual({ min: 0, max: 99999 });
    expect(resolveBirthWeightBounds({ min: 0, max: 99999 }).bounds).toEqual({ min: 0, max: 99999 });
    expect(resolveBirthWeightBounds({ min: -1, max: 7000 })).toEqual({
      bounds: { max: 7000 },
      issues: [{ kind: 'outsideOuterLimit', bound: 'min' }],
    });
    expect(resolveBirthWeightBounds({ min: 300, max: 100000 })).toEqual({
      bounds: { min: 300 },
      issues: [{ kind: 'outsideOuterLimit', bound: 'max' }],
    });
  });

  it('min above max drops both; min equal to max is allowed here', () => {
    expect(resolveBirthWeightBounds({ min: 7000, max: 300 })).toEqual({ bounds: {}, issues: [{ kind: 'minAboveMax' }] });
    expect(resolveBirthWeightBounds({ min: 3000, max: 3000 }).bounds).toEqual({ min: 3000, max: 3000 });
  });

  it('a unit that is not grams drops both; no unit is fine', () => {
    expect(resolveBirthWeightBounds({ min: 3, max: 7, unit: 'kg' })).toEqual({ bounds: {}, issues: [{ kind: 'unitMismatch' }] });
    expect(resolveBirthWeightBounds({ min: 300 }).issues).toEqual([]);
  });

  it('the result is frozen', () => {
    expect(Object.isFrozen(resolveBirthWeightBounds({ min: 300 }).bounds)).toBe(true);
  });
});
