import { describe, it, expect } from 'vitest';

import { FIELD_ID, INFUSION_INPUT_ID } from '../../constants';
import { getValidationRanges } from '../../ranges/rangeProfiles';
import { getCardErrors } from '../saveRules';
import { formatRangeBound, rangeMessageValues } from '../validationError';

/** Range bounds printed as Android's message strings print them (strings.xml temp_error_new %.1f; the others %d / %s). */
describe('rangeMessageValues', () => {
  const ranges = getValidationRanges('default');

  it('prints the temperature range with one decimal, as Android temp_error_new (%.1f)', () => {
    expect(rangeMessageValues(ranges[FIELD_ID.TEMPERATURE])).toEqual({ min: '89.6', max: '109.0' });
  });

  it('prints the whole-number ranges without a decimal (Android %d / %s)', () => {
    expect(rangeMessageValues(ranges[FIELD_ID.BASELINE_FHR])).toEqual({ min: '90', max: '220' });
    expect(rangeMessageValues(ranges[FIELD_ID.PULSE])).toEqual({ min: '30', max: '250' });
    expect(rangeMessageValues(ranges[FIELD_ID.SYSTOLIC_BP])).toEqual({ min: '30', max: '300' });
    expect(rangeMessageValues(ranges[FIELD_ID.DIASTOLIC_BP])).toEqual({ min: '20', max: '180' });
    expect(rangeMessageValues(ranges[FIELD_ID.CONTRACTION_DURATION])).toEqual({ min: '0', max: '100' });
    expect(rangeMessageValues(ranges[INFUSION_INPUT_ID.STRENGTH])).toEqual({ min: '1', max: '10' });
    expect(rangeMessageValues(ranges[INFUSION_INPUT_ID.INFUSION_RATE])).toEqual({ min: '5', max: '60' });
  });

  it('is empty for a message without a range', () => {
    expect(rangeMessageValues(null)).toEqual({});
  });

  it('formats one bound by unit', () => {
    expect(formatRangeBound(95, 'degF')).toBe('95.0');
    expect(formatRangeBound(98.65, 'degF')).toBe('98.7');
    expect(formatRangeBound(120, 'bpm')).toBe('120');
  });

  it('fills the Save error of an out-of-range temperature with "109.0"', () => {
    const [error] = getCardErrors({ values: { temperature: '120' } }, 'default');
    expect(rangeMessageValues(error!.range)).toEqual({ min: '89.6', max: '109.0' });
  });
});
