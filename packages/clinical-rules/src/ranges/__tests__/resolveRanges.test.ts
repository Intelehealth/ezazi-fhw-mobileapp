import { describe, it, expect } from 'vitest';
import { getStepperSpec } from '../../fields/stepper';
import { LOCKED_FIELD_IDS, isLockedField } from '../../fields/lockedFields';
import { getCardErrors } from '../../validation/saveRules';
import { checkInfusionRateOnBlur, checkInfusionRateTyping, checkStrengthTyping } from '../../validation/typingRules';
import { BASE_RANGES } from '../baseRanges';
import { fractionDigitsOf } from '../inputBounds';
import { RANGE_OUTER_LIMITS, getRangeOuterLimit } from '../rangeLimits';
import { getValidationRanges } from '../rangeProfiles';
import { resolveRangeTable } from '../resolveRanges';
import type { RangeId, RangeOverrideInput, StepperId } from '../types';

/** A server override as it must arrive: its numbers with the package's unit and decimals. */
const sent = (id: RangeId, values: RangeOverrideInput): RangeOverrideInput => ({
  unit: BASE_RANGES[id].unit,
  decimals: fractionDigitsOf(id),
  ...values,
});

const RANGE_IDS = Object.keys(BASE_RANGES) as RangeId[];

// Android's keystroke limits (PartogramQueryListingAdapter 307-347, 756-757, 980-981, 1216-1220).
const ANDROID_INPUT_BOX_MAX: Record<RangeId, number> = {
  baselineFhr: 999,
  pulse: 999,
  systolicBp: 999,
  diastolicBp: 999,
  temperature: 999.9,
  contractionDuration: 999,
  oxytocinStrength: 99.99,
  infusionRate: 99,
};

describe('outer limits (interim: the input box)', () => {
  it('is 0 to the largest value the Android input box takes', () => {
    for (const id of RANGE_IDS) {
      expect(getRangeOuterLimit(id).min).toBe(0);
      expect(getRangeOuterLimit(id).max).toBeCloseTo(ANDROID_INPUT_BOX_MAX[id], 10);
    }
  });

  it('holds every Android range', () => {
    for (const id of RANGE_IDS) {
      expect(BASE_RANGES[id].min).toBeGreaterThanOrEqual(RANGE_OUTER_LIMITS[id].min);
      expect(BASE_RANGES[id].max).toBeLessThanOrEqual(RANGE_OUTER_LIMITS[id].max);
    }
  });
});

describe('resolveRangeTable', () => {
  it('with no overrides equals the profile, range by range', () => {
    const { table, issues } = resolveRangeTable('default', {});
    expect(issues).toEqual([]);
    expect({ ...table }).toEqual({ ...getValidationRanges('default') });
  });

  it('applies a min/max inside the limit and keeps unit, check point and source', () => {
    const { table, issues } = resolveRangeTable('default', { pulse: sent('pulse', { min: 40, max: 200 }) });
    expect(issues).toEqual([]);
    expect(table.pulse).toEqual({ ...BASE_RANGES.pulse, min: 40, max: 200 });
    expect(table.systolicBp).toEqual(BASE_RANGES.systolicBp);
  });

  it('keeps the base bound for a missing or null bound', () => {
    expect(resolveRangeTable('default', { pulse: sent('pulse', { max: 200 }) }).table.pulse.min).toBe(30);
    expect(resolveRangeTable('default', { pulse: sent('pulse', { min: null, max: 200 }) }).table.pulse.min).toBe(30);
  });

  it('clamps a value outside the outer limit and says so', () => {
    const { table, issues } = resolveRangeTable('default', { pulse: sent('pulse', { min: -5, max: 5000 }) });
    expect([table.pulse.min, table.pulse.max]).toEqual([0, 999]);
    expect(issues).toEqual([
      { kind: 'clamped', id: 'pulse', bound: 'min', value: -5, usedValue: 0 },
      { kind: 'clamped', id: 'pulse', bound: 'max', value: 5000, usedValue: 999 },
    ]);
  });

  it('rejects a value with more decimals than the box takes, or not a number', () => {
    const { table, issues } = resolveRangeTable('default', {
      temperature: sent('temperature', { min: 89.65 }),
      pulse: sent('pulse', { max: Number.NaN }),
      baselineFhr: sent('baselineFhr', { max: 200.5 }),
    });
    expect(table.temperature.min).toBe(89.6);
    expect(table.pulse.max).toBe(250);
    expect(table.baselineFhr.max).toBe(220);
    expect(issues.map((issue) => issue.kind)).toEqual(['invalidValue', 'invalidValue', 'invalidValue']);
  });

  it('accepts a one-decimal temperature', () => {
    expect(resolveRangeTable('default', { temperature: sent('temperature', { min: 95.5, max: 104.5 }) }).table.temperature).toMatchObject({
      min: 95.5,
      max: 104.5,
    });
  });

  it('keeps the profile range when min is not below max', () => {
    const { table, issues } = resolveRangeTable('default', { pulse: sent('pulse', { min: 200, max: 200 }) });
    expect(table.pulse).toEqual(BASE_RANGES.pulse);
    expect(issues).toEqual([{ kind: 'minNotBelowMax', id: 'pulse', min: 200, max: 200 }]);
  });

  it('does not use numbers sent without their unit and decimals (no unit is assumed)', () => {
    for (const override of [{ min: 35, max: 42 }, { min: 35, max: 42, unit: 'degF' }, { max: 42, decimals: 1 }]) {
      const { table, issues } = resolveRangeTable('default', { temperature: override });
      expect(table.temperature).toEqual(BASE_RANGES.temperature);
      expect(issues).toEqual([{ kind: 'unitOrDecimalsMissing', id: 'temperature' }]);
    }
    // Unit and decimals alone, with no numbers, change nothing and need nothing.
    expect(resolveRangeTable('default', { temperature: { unit: 'degF', decimals: 1 } }).issues).toEqual([]);
  });

  it('ignores an id the package has no range for', () => {
    const { table, issues } = resolveRangeTable('default', { contractionsPer10Min: { min: 0, max: 9 } });
    expect(issues).toEqual([{ kind: 'unknownRange', id: 'contractionsPer10Min' }]);
    expect(Object.keys(table)).toEqual(RANGE_IDS);
  });

  it('returns frozen data', () => {
    const { table } = resolveRangeTable('default', { pulse: sent('pulse', { min: 40, max: 200 }) });
    expect(Object.isFrozen(table)).toBe(true);
    expect(Object.isFrozen(table.pulse)).toBe(true);
  });
});

describe('every check gives the same answer for a profile and its unchanged resolved table', () => {
  const resolved = resolveRangeTable('default', {}).table;
  const samples = ['', '0', '1.', '29', '30', '89.6', '109', '110', '250', '251', '999', 'abc'];

  it('getCardErrors', () => {
    for (const id of ['baselineFhr', 'pulse', 'systolicBp', 'temperature', 'contractionDuration'] as const) {
      for (const text of samples) {
        const input = { values: { [id]: text } };
        expect(getCardErrors(input, resolved)).toEqual(getCardErrors(input, 'default'));
      }
    }
  });

  it('getStepperSpec', () => {
    const ids: StepperId[] = ['baselineFhr', 'pulse', 'systolicBp', 'diastolicBp', 'temperature', 'contractionsPer10Min', 'contractionDuration', 'oxytocinStrength', 'infusionRate'];
    for (const id of ids) expect(getStepperSpec(id, resolved)).toEqual(getStepperSpec(id, 'default'));
  });

  it('typing checks', () => {
    for (const text of samples) {
      expect(checkStrengthTyping(text, resolved)).toEqual(checkStrengthTyping(text, 'default'));
      expect(checkInfusionRateTyping(text, resolved)).toEqual(checkInfusionRateTyping(text, 'default'));
      expect(checkInfusionRateOnBlur(text, resolved)).toEqual(checkInfusionRateOnBlur(text, 'default'));
    }
  });

  it('a changed range reaches Save and the stepper', () => {
    const narrowed = resolveRangeTable('default', { pulse: sent('pulse', { min: 40, max: 200 }) }).table;
    expect(getCardErrors({ values: { pulse: '35' } }, narrowed).map((error) => error.reason)).toEqual(['outOfRange']);
    expect(getCardErrors({ values: { pulse: '35' } }, 'default')).toEqual([]);
    expect(getStepperSpec('pulse', narrowed)).toMatchObject({ min: 40, max: 200 });
  });
});

describe('locked fields (interim: every Stage 1/2 field)', () => {
  it('locks all 26 Stage 1/2 fields', () => {
    expect(LOCKED_FIELD_IDS).toHaveLength(26);
    expect(isLockedField('pulse')).toBe(true);
    expect(isLockedField('birthWeight')).toBe(false);
  });
});
