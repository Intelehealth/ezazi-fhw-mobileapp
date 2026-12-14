import '@/core/i18n';
import { act, renderHook } from '@testing-library/react-native';
import { FIELD_ID, getCardLayout, getStepperSpec } from '@ezazi/clinical-rules';
import type { FieldId, StepperId } from '@ezazi/clinical-rules';

import { sanitizeStepperText, stepValue } from '@/core/ui/stepperValue';

import { useCaptureForm } from '../useCaptureForm';

/** Stage 1 entry rules as a nurse meets them: keystroke filters, live checks and Save, against Android's adapter. */
const LAYOUT = getCardLayout('Stage1_Hour1_1')!;
const setup = () => renderHook(() => useCaptureForm(LAYOUT, 'default'));
const bounds = (id: StepperId) => getStepperSpec(id, 'default');
const keep = (id: StepperId, typed: string) => sanitizeStepperText(typed, bounds(id));

describe('Stage 1 QA: keystroke filters (PartogramQueryListingAdapter 307-347)', () => {
  it.each([
    [FIELD_ID.BASELINE_FHR, '14a0', '140'],
    [FIELD_ID.BASELINE_FHR, '1400', '140'], // LengthFilter(3)
    [FIELD_ID.BASELINE_FHR, '1.5', '1'], // digits only, no point
    [FIELD_ID.PULSE, '-72', '72'],
    [FIELD_ID.SYSTOLIC_BP, '1 20', '120'],
    [FIELD_ID.CONTRACTIONS_PER_10MIN, '12', '1'], // LengthFilter(1)
    [FIELD_ID.CONTRACTION_DURATION, '1000', '100'],
    [FIELD_ID.TEMPERATURE, '98.65', '98.6'], // DecimalDigitsInputFilter(3, 1)
    [FIELD_ID.TEMPERATURE, '1234', '123'],
    [FIELD_ID.TEMPERATURE, '98.6.2', '98.62'.slice(0, 4)],
    [FIELD_ID.TEMPERATURE, '98.', '98.'],
  ] as [StepperId, string, string][])('%s: "%s" is kept as "%s"', (id, typed, kept) => {
    expect(keep(id, typed)).toBe(kept);
  });

  it('steppers move by Figma\'s step, stay inside Android\'s range and start on the first non-alert value', () => {
    const fhr = bounds(FIELD_ID.BASELINE_FHR);
    expect(stepValue('', 1, fhr)).toBe('110');
    expect(stepValue('220', 1, fhr)).toBe('220');
    expect(stepValue('90', -1, fhr)).toBe('90');
    const temp = bounds(FIELD_ID.TEMPERATURE);
    expect(stepValue('', 1, temp)).toBe('95');
    expect(stepValue('98.5', 1, temp)).toBe('98.6');
    expect(stepValue('109', 1, temp)).toBe('109');
    expect(stepValue('89.6', -1, temp)).toBe('89.6');
  });
});

describe('Stage 1 QA: live checks while typing', () => {
  it('diastolic is cleared the moment it reaches systolic, and kept while below (Android validDiastolicBP)', () => {
    const { result } = setup();
    act(() => result.current.api.setValue('systolicBp', '120'));
    for (const typed of ['1', '11', '119']) {
      act(() => result.current.api.setValue('diastolicBp', typed));
      expect(result.current.api.fieldValue('diastolicBp')).toBe(typed);
    }
    act(() => result.current.api.setValue('diastolicBp', '120'));
    expect(result.current.api.fieldValue('diastolicBp')).toBe('');
    expect(result.current.api.fieldError('diastolicBp')).toBe('Diastolic BP must be less than Systolic BP');
  });

  it('an out-of-range Oxytocin strength is cleared with Android\'s text; a rate under 5 warns, over 60 is cleared', () => {
    const { result } = setup();
    act(() => result.current.api.setInfusionAnswer('oxytocin', 'yes'));
    act(() => result.current.api.setInfusionInput('oxytocin', 'oxytocinStrength', '11'));
    expect(result.current.api.infusionAnswer('oxytocin').entry.strength).toBe('');
    expect(result.current.api.infusionErrors('oxytocin').oxytocinStrength).toBe('Strength must be in range of 1 to 10');

    act(() => result.current.api.setInfusionInput('oxytocin', 'infusionRate', '4'));
    expect(result.current.api.infusionErrors('oxytocin').infusionRate).toBe('Infusion Rate must be in range of 5 to 60');
    expect(result.current.api.infusionAnswer('oxytocin').entry.infusionRate).toBe('4');
    act(() => result.current.api.setInfusionInput('oxytocin', 'infusionRate', '61'));
    expect(result.current.api.infusionAnswer('oxytocin').entry.infusionRate).toBe('');
  });

  it.each<[FieldId, string, string]>([
    [FIELD_ID.BASELINE_FHR, '89', 'Please enter Baseline FHR in between 90 and 220'],
    [FIELD_ID.PULSE, '251', 'Please enter Pulse in between 30 and 250'],
    [FIELD_ID.SYSTOLIC_BP, '301', 'Please enter Systolic BP in between 30 and 300'],
    [FIELD_ID.CONTRACTION_DURATION, '101', 'Please enter Duration of contraction in between 0 and 100'],
  ])('%s %s shows Android\'s message once its box is left', (id, typed, message) => {
    const { result } = setup();
    act(() => result.current.api.setValue(id, typed));
    act(() => result.current.api.leaveField(id));
    expect(result.current.api.fieldError(id)).toBe(message);
  });

  it('Save is blocked by the first Android error, writes nothing (onValid not called), and names its tab', async () => {
    const { result } = setup();
    act(() => result.current.api.setValue('pulse', '5'));
    const onValid = jest.fn();
    const onInvalid = jest.fn();
    await act(async () => result.current.submit(onValid, onInvalid));
    expect(onValid).not.toHaveBeenCalled();
    expect(onInvalid).toHaveBeenCalledWith('woman');
  });

  it('a valid card passes the gate and hands over the trimmed-at-save values untouched', async () => {
    const { result } = setup();
    act(() => result.current.api.setValue('baselineFhr', '140'));
    const onValid = jest.fn();
    await act(async () => result.current.submit(onValid, jest.fn()));
    expect(onValid).toHaveBeenCalledTimes(1);
    expect(onValid.mock.calls[0][0].values.baselineFhr).toBe('140');
  });
});
