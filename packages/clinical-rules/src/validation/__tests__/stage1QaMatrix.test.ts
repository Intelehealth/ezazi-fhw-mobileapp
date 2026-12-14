import { describe, it, expect } from 'vitest';

import { getAlertCode } from '../../alerts/alertCode';
import { FIELD_ID } from '../../constants';
import type { FieldId } from '../../constants';
import { getCardLayout, getFieldOptions, getSosLayout, getField } from '../../fields/cardFields';
import { filterDigits, filterFreeText } from '../../fields/textInput';
import { getStepperSpec } from '../../fields/stepper';
import { INPUT_LIMITS } from '../../ranges/inputLimits';
import { buildNewCardObs } from '../../save/newCardObs';
import { buildEditedCardObs } from '../../save/editedCardObs';
import { getCardErrors } from '../saveRules';
import { checkDiastolicTyping, systolicClearsDiastolic } from '../typingRules';
import type { CardInput } from '../types';

/**
 * Stage 1 QA matrix. Oracle: Android `whitelabel-master` 4a010a3 (PartogramConstants, ValidationConstants.kt,
 * AppConstants.java, ValidatePartogramFields, PartogramDataCaptureActivity.saveObs, PartogramAlertEngine,
 * PartogramQueryListingAdapter, strings.xml). Every number below was read from those files, not from the package.
 */

const NO = { answer: 'no' as const, entry: {} };
const card = (values: CardInput['values']): CardInput => ({ values, oxytocin: NO, ivFluids: NO, medicine: { answer: 'no', medicines: [] } });
const errorIds = (values: CardInput['values']) => getCardErrors(card(values), 'default').map((e) => e.id);

describe('Stage 1 QA: field widgets, option values and stored strings against Android (PartogramConstants 126-451)', () => {
  // [field, Android option values in Android order]
  const ANDROID_OPTIONS: [FieldId, string[]][] = [
    [FIELD_ID.COMPANION, ['Y', 'N', 'D']],
    [FIELD_ID.PAIN_RELIEF, ['Y', 'N', 'D']],
    [FIELD_ID.ORAL_FLUID, ['Y', 'N', 'D']],
    [FIELD_ID.POSTURE, ['SP', 'MO']],
    [FIELD_ID.FHR_DECELERATION, ['N', 'E', 'L', 'V']],
    [FIELD_ID.AMNIOTIC_FLUID, ['I', 'C', 'M+', 'M++', 'M+++', 'B']],
    [FIELD_ID.FETAL_POSITION, ['A', 'P', 'T']],
    [FIELD_ID.CAPUT, ['0', '+', '++', '+++']],
    [FIELD_ID.MOULDING, ['0', '+', '++', '+++']],
    [FIELD_ID.URINE_PROTEIN, ['Negative', 'Trace', 'P1+', 'P2+', 'P3+', 'P4+']],
    [FIELD_ID.URINE_ACETONE, ['Negative', 'Trace', 'A1+', 'A2+', 'A3+', 'A4+']],
    [FIELD_ID.CERVIX, ['10', '9', '8', '7', '6', '5']], // Stage 1 list
    [FIELD_ID.DESCENT, ['5', '4', '3', '2', '1', '0']],
  ];

  it.each(ANDROID_OPTIONS)('%s offers exactly Android\'s stored values, in Android\'s order, in Stage 1', (id, values) => {
    const field = getField(id)!;
    expect(getFieldOptions(field, 1 as never).map((o) => o.value)).toEqual(values);
  });

  it('Android option labels (English defaults) are kept for every select', () => {
    const labels = (id: FieldId) => getFieldOptions(getField(id)!, 1 as never).map((o) => o.androidLabel);
    expect(labels(FIELD_ID.AMNIOTIC_FLUID)).toEqual([
      'I (Intact)',
      'C (Clear fluid)',
      'M+ (Meconium stained fluid-Nonsignificant)',
      'M++ (Meconium stained fluid-Medium)',
      'M+++ (Meconium stained fluid-Thick)',
      'B (Blood stained)',
    ]);
    expect(labels(FIELD_ID.URINE_PROTEIN)).toEqual(['No Proteinuria (P-)', 'Trace of Proteinuria (P Trace)', 'P1+', 'P2+', 'P3+', 'P4+']);
    expect(labels(FIELD_ID.URINE_ACETONE)).toEqual(['No Acetonuria (A-)', 'Trace of Acetonuria (A Trace)', 'A1+', 'A2+', 'A3+', 'A4+']);
    expect(labels(FIELD_ID.MOULDING)).toEqual(['0 (None)', '+ (Sutures apposed)', '++ (Sutures overlapped but reducible)', '+++ (Sutures overlapped but not reducible)']);
  });

  it('typed inputs carry Android\'s keystroke limits (adapter 307-347)', () => {
    expect(INPUT_LIMITS[FIELD_ID.BASELINE_FHR]).toEqual({ kind: 'integer', maxDigits: 3 });
    expect(INPUT_LIMITS[FIELD_ID.PULSE]).toEqual({ kind: 'integer', maxDigits: 3 });
    expect(INPUT_LIMITS[FIELD_ID.SYSTOLIC_BP]).toEqual({ kind: 'integer', maxDigits: 3 });
    expect(INPUT_LIMITS[FIELD_ID.DIASTOLIC_BP]).toEqual({ kind: 'integer', maxDigits: 3 });
    expect(INPUT_LIMITS[FIELD_ID.CONTRACTIONS_PER_10MIN]).toEqual({ kind: 'integer', maxDigits: 1 });
    expect(INPUT_LIMITS[FIELD_ID.CONTRACTION_DURATION]).toEqual({ kind: 'integer', maxDigits: 3 });
    // LengthFilter(5) + DecimalDigitsInputFilter(3, 1)
    expect(INPUT_LIMITS[FIELD_ID.TEMPERATURE]).toEqual({ kind: 'decimal', maxLength: 5, maxIntegerDigits: 3, maxFractionDigits: 1 });
  });

  it('Stage 1 hourly "_1" cards show the Supportive care fields; "_2" cards do not (TimelineAdapter 399-402)', () => {
    const ids = (name: string) => getCardLayout(name)!.sections.flatMap((s) => s.fields.map((f) => f.id));
    expect(ids('Stage1_Hour2_1')).toContain(FIELD_ID.COMPANION);
    expect(ids('Stage1_Hour2_2')).not.toContain(FIELD_ID.COMPANION);
  });

  it('exam fields (Pulse, BP, temperature, urine, amniotic fluid, position, caput, moulding, cervix, descent) only on Hour 1/5/9/13 "_1" (checkFiveHourField)', () => {
    const exam = [FIELD_ID.PULSE, FIELD_ID.SYSTOLIC_BP, FIELD_ID.DIASTOLIC_BP, FIELD_ID.TEMPERATURE, FIELD_ID.URINE_PROTEIN, FIELD_ID.URINE_ACETONE, FIELD_ID.AMNIOTIC_FLUID, FIELD_ID.FETAL_POSITION, FIELD_ID.CAPUT, FIELD_ID.MOULDING, FIELD_ID.CERVIX, FIELD_ID.DESCENT];
    const ids = (name: string) => getCardLayout(name)!.sections.flatMap((s) => s.fields.map((f) => f.id));
    for (const name of ['Stage1_Hour1_1', 'Stage1_Hour5_1', 'Stage1_Hour9_1', 'Stage1_Hour13_1']) exam.forEach((id) => expect(ids(name)).toContain(id));
    for (const name of ['Stage1_Hour2_1', 'Stage1_Hour3_1', 'Stage1_Hour4_2', 'Stage1_Hour6_1', 'Stage1_Hour15_2']) exam.forEach((id) => expect(ids(name)).not.toContain(id));
  });

  it('every card shows FHR, deceleration, contractions, duration and the three Medication fields, Assessment, Plan, Supervisor', () => {
    const always = [FIELD_ID.BASELINE_FHR, FIELD_ID.FHR_DECELERATION, FIELD_ID.CONTRACTIONS_PER_10MIN, FIELD_ID.CONTRACTION_DURATION, FIELD_ID.OXYTOCIN, FIELD_ID.MEDICINE, FIELD_ID.IV_FLUIDS, FIELD_ID.ASSESSMENT, FIELD_ID.PLAN, FIELD_ID.SUPERVISOR_DOCTOR];
    for (const name of ['Stage1_Hour1_1', 'Stage1_Hour1_2', 'Stage1_Hour8_2', 'Stage1_Hour15_2']) {
      const ids = getCardLayout(name)!.sections.flatMap((s) => s.fields.map((f) => f.id));
      always.forEach((id) => expect(ids).toContain(id));
    }
  });

  it('an SOS card shows every field of Stage 1 (HOURLY with a non-normal type)', () => {
    expect(getSosLayout(1 as never).sections.flatMap((s) => s.fields)).toHaveLength(26);
  });
});

describe('Stage 1 QA: Save ranges, inclusive bounds (ValidationConstants.kt, AppConstants.java)', () => {
  const cases: [FieldId, number, number][] = [
    [FIELD_ID.BASELINE_FHR, 90, 220],
    [FIELD_ID.PULSE, 30, 250],
    [FIELD_ID.SYSTOLIC_BP, 30, 300],
    [FIELD_ID.CONTRACTION_DURATION, 0, 100],
    [FIELD_ID.TEMPERATURE, 89.6, 109.0],
  ];

  it.each(cases)('%s: min and max are saved, one step outside is rejected', (id, min, max) => {
    const step = id === FIELD_ID.TEMPERATURE ? 0.1 : 1;
    expect(errorIds({ [id]: String(min) })).toEqual([]);
    expect(errorIds({ [id]: String(max) })).toEqual([]);
    expect(errorIds({ [id]: String(Number((min - step).toFixed(1))) })).toEqual([id]);
    expect(errorIds({ [id]: String(Number((max + step).toFixed(1))) })).toEqual([id]);
  });

  it('diastolic: 20..180 and strictly below systolic, only checked when both are filled (isValidDiastolicBP)', () => {
    expect(errorIds({ systolicBp: '120', diastolicBp: '20' })).toEqual([]);
    expect(errorIds({ systolicBp: '200', diastolicBp: '180' })).toEqual([]);
    expect(errorIds({ systolicBp: '120', diastolicBp: '19' })).toEqual(['diastolicBp']);
    expect(errorIds({ systolicBp: '300', diastolicBp: '181' })).toEqual(['diastolicBp']);
    expect(errorIds({ systolicBp: '120', diastolicBp: '120' })).toEqual(['diastolicBp']);
    expect(errorIds({ systolicBp: '', diastolicBp: '500' })).toEqual([]); // Android: no check without systolic
    expect(errorIds({ diastolicBp: '500' })).toEqual([]);
    expect(errorIds({ systolicBp: '120', diastolicBp: '' })).toEqual([]);
  });

  it('contractions per 10 min has no Save check (Android saveObs has none)', () => {
    expect(errorIds({ contractionsPer10Min: '9' })).toEqual([]);
    expect(errorIds({ contractionsPer10Min: '0' })).toEqual([]);
  });

  it('values are trimmed with Java trim before checking; blank counts as empty', () => {
    expect(errorIds({ baselineFhr: '  140 ' })).toEqual([]);
    expect(errorIds({ baselineFhr: '   ' })).toEqual([]);
    expect(errorIds({ baselineFhr: ' 140' })).toEqual(['baselineFhr']); // NBSP is not trimmed by Java trim
  });

  it('a temperature typed with a trailing point or no integer part parses as Java Double.parseDouble does', () => {
    expect(errorIds({ temperature: '98.' })).toEqual([]);
    expect(errorIds({ temperature: '.5' })).toEqual(['temperature']); // 0.5 is out of range, not "not a number"
  });

  it('reports errors in Android\'s order and Android shows the first: Oxytocin, IV, Medicine, FHR, Pulse, Systolic, Diastolic, Temp, Duration', () => {
    const all = getCardErrors(
      {
        values: { baselineFhr: '1', pulse: '1', systolicBp: '1', diastolicBp: '1', temperature: '1', contractionDuration: '999' },
        oxytocin: { answer: 'yes', entry: {} },
        ivFluids: { answer: 'yes', entry: {} },
        medicine: { answer: 'yes', medicines: [] },
      },
      'default',
    ).map((e) => e.id);
    expect(all).toEqual(['oxytocin', 'ivFluids', 'medicine', 'baselineFhr', 'pulse', 'systolicBp', 'diastolicBp', 'temperature', 'contractionDuration']);
  });

  it('infusion: Yes needs strength/type, a status and a rate 5..60 inclusive (Medication.isValidInfusion)', () => {
    const ox = (entry: object): CardInput => ({ values: {}, oxytocin: { answer: 'yes', entry } });
    const ok = { strength: '5', infusionRate: '5', infusionStatus: 'Started' };
    expect(getCardErrors(ox(ok), 'default')).toEqual([]);
    expect(getCardErrors(ox({ ...ok, infusionRate: '60' }), 'default')).toEqual([]);
    expect(getCardErrors(ox({ ...ok, infusionRate: '4' }), 'default')).toHaveLength(1);
    expect(getCardErrors(ox({ ...ok, infusionRate: '61' }), 'default')).toHaveLength(1);
    expect(getCardErrors(ox({ ...ok, infusionStatus: '' }), 'default')).toHaveLength(1);
    expect(getCardErrors(ox({ ...ok, strength: '' }), 'default')).toHaveLength(1);
    const iv = (entry: object): CardInput => ({ values: {}, ivFluids: { answer: 'yes', entry } });
    expect(getCardErrors(iv({ type: 'Normal Saline', infusionRate: '20', infusionStatus: 'Stopped' }), 'default')).toEqual([]);
    expect(getCardErrors(iv({ infusionRate: '20', infusionStatus: 'Stopped' }), 'default')).toHaveLength(1);
  });
});

describe('Stage 1 QA: typing checks (adapter 857-901)', () => {
  it('diastolic: cleared with no systolic; cleared when not below systolic; kept when below', () => {
    expect(checkDiastolicTyping('', '80').kind).toBe('clear');
    expect(checkDiastolicTyping('120', '120').kind).toBe('clear');
    expect(checkDiastolicTyping('120', '121').kind).toBe('clear');
    expect(checkDiastolicTyping('120', '119').kind).toBe('accept');
    expect(checkDiastolicTyping('120', '').kind).toBe('accept');
  });

  it('lowering systolic below a filled diastolic clears the diastolic; equal does not (clearDiastolic uses <)', () => {
    expect(systolicClearsDiastolic('80', '90')).toBe(true);
    expect(systolicClearsDiastolic('90', '90')).toBe(false);
  });

  it('digit filter and free-text filter follow Android', () => {
    expect(filterDigits('1a2.3 4')).toBe('1234');
    expect(filterFreeText('dr é#1 x')).toBe('Dr #1 x');
    expect(filterFreeText('')).toBe('');
  });
});

describe('Stage 1 QA: alert codes written in obs.comment (PartogramAlertEngine.getAlertNameUpdated)', () => {
  const numeric: [FieldId, [string, string][]][] = [
    [FIELD_ID.BASELINE_FHR, [['109', 'R'], ['110', 'G'], ['159', 'G'], ['160', 'R']]],
    [FIELD_ID.PULSE, [['59', 'R'], ['60', 'G'], ['119', 'G'], ['120', 'R']]],
    [FIELD_ID.SYSTOLIC_BP, [['79', 'R'], ['80', 'G'], ['139', 'G'], ['140', 'R']]],
    [FIELD_ID.DIASTOLIC_BP, [['20', 'G'], ['89', 'G'], ['90', 'R']]],
    [FIELD_ID.TEMPERATURE, [['94.9', 'R'], ['95', 'G'], ['99.4', 'G'], ['99.5', 'R']]],
    [FIELD_ID.CONTRACTIONS_PER_10MIN, [['0', 'R'], ['2', 'R'], ['3', 'G'], ['5', 'G'], ['6', 'R']]],
    [FIELD_ID.CONTRACTION_DURATION, [['19', 'R'], ['20', 'G'], ['60', 'G'], ['61', 'R']]],
  ];
  it.each(numeric)('%s boundaries', (id, rows) => {
    for (const [value, code] of rows) expect([id, value, getAlertCode(id, value)]).toEqual([id, value, code]);
  });

  it('select alerts: Android R values, everything else G; empty is ""', () => {
    const red: [FieldId, string[]][] = [
      [FIELD_ID.COMPANION, ['N']],
      [FIELD_ID.PAIN_RELIEF, ['N']],
      [FIELD_ID.ORAL_FLUID, ['N']],
      [FIELD_ID.POSTURE, ['SP']],
      [FIELD_ID.FHR_DECELERATION, ['L']],
      [FIELD_ID.FETAL_POSITION, ['P', 'T']],
      [FIELD_ID.CAPUT, ['+++']],
      [FIELD_ID.MOULDING, ['+++']],
      [FIELD_ID.URINE_PROTEIN, ['P2+', 'P3+', 'P4+']],
      [FIELD_ID.URINE_ACETONE, ['A2+', 'A3+', 'A4+']],
    ];
    for (const [id, values] of red) {
      const all = getFieldOptions(getField(id)!, 1 as never).map((o) => o.value);
      for (const v of all) expect([id, v, getAlertCode(id, v)]).toEqual([id, v, values.includes(v) ? 'R' : 'G']);
      expect(getAlertCode(id, '')).toBe('');
    }
  });

  it('Cervix, Descent, Supervisor are always G when filled (Android has no rule)', () => {
    expect(getAlertCode(FIELD_ID.CERVIX, '5')).toBe('G');
    expect(getAlertCode(FIELD_ID.DESCENT, '0')).toBe('G');
    expect(getAlertCode(FIELD_ID.SUPERVISOR_DOCTOR, 'Dr A')).toBe('G');
  });

  it('is case-insensitive like equalsIgnoreCase', () => {
    expect(getAlertCode(FIELD_ID.COMPANION, 'n')).toBe('R');
    expect(getAlertCode(FIELD_ID.URINE_PROTEIN, 'p2+')).toBe('R');
  });
});

describe('Stage 1 QA: stepper bounds shown to the nurse', () => {
  it('base value is the lowest non-alert value; max and min are Android\'s range', () => {
    expect(getStepperSpec(FIELD_ID.BASELINE_FHR, 'default')).toMatchObject({ min: 90, max: 220, base: 110, step: 1 });
    expect(getStepperSpec(FIELD_ID.PULSE, 'default')).toMatchObject({ min: 30, max: 250, base: 60 });
    expect(getStepperSpec(FIELD_ID.SYSTOLIC_BP, 'default')).toMatchObject({ min: 30, max: 300, base: 80 });
    expect(getStepperSpec(FIELD_ID.DIASTOLIC_BP, 'default')).toMatchObject({ min: 20, max: 180, base: 20 });
    expect(getStepperSpec(FIELD_ID.TEMPERATURE, 'default')).toMatchObject({ min: 89.6, max: 109, base: 95, step: 0.1, fractionDigits: 1 });
    expect(getStepperSpec(FIELD_ID.CONTRACTIONS_PER_10MIN, 'default')).toMatchObject({ min: 0, max: 9, base: 3 });
    expect(getStepperSpec(FIELD_ID.CONTRACTION_DURATION, 'default')).toMatchObject({ min: 0, max: 100, base: 20 });
  });
});

describe('Stage 1 QA: obs a new card writes (PartogramDataCaptureActivity.saveObs)', () => {
  it('writes trimmed values with their alert code, Android\'s "No" rows and the infusion JSON, in field order', () => {
    const drafts = buildNewCardObs({
      values: { companion: 'Y', baselineFhr: ' 165 ', temperature: '98.6', amnioticFluid: 'M+++', supervisorDoctor: ' Dr Rao ', caput: '' },
      oxytocin: { answer: 'yes', entry: { strength: '5', infusionRate: '20', infusionStatus: 'Started' } },
      ivFluids: { answer: 'no', entry: {} },
      medicine: { answer: 'no', medicines: [] },
    });
    expect(drafts.map((d) => [d.fieldId, d.value, d.comment])).toEqual([
      ['companion', 'Y', 'G'],
      ['baselineFhr', '165', 'R'],
      ['amnioticFluid', 'M+++', 'R'],
      ['temperature', '98.6', 'G'],
      ['oxytocin', '{"infusionRate":"20","infusionStatus":"Started","strength":"5"}', null],
      ['medicine', 'No', null],
      ['ivFluids', 'No', null],
      ['supervisorDoctor', 'Dr Rao', 'G'],
    ]);
  });

  it('an untouched card writes no value obs at all', () => {
    expect(buildNewCardObs({ values: {} })).toEqual([]);
  });

  it('Android edit rewrites the oldest live row of a concept and inserts when none exists', () => {
    const edit = buildEditedCardObs(
      [
        { uuid: 'new', fieldId: 'baselineFhr', value: '150', createdAt: '2026-01-01 10:05:00' },
        { uuid: 'old', fieldId: 'baselineFhr', value: '140', createdAt: '2026-01-01 10:00:00' },
      ],
      { values: { baselineFhr: '145', pulse: '80' } },
    );
    expect(edit.update.map((u) => [u.uuid, u.value, u.comment])).toEqual([['old', '145', 'G']]);
    expect(edit.insert.map((d) => [d.fieldId, d.value])).toEqual([['pulse', '80']]);
  });
});
