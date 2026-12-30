import { describe, expect, it } from 'vitest';

import { POSTPARTUM_SECTION_ID, RISK_GROUP, STAGE, type StageId } from '../../constants';
import { POSTPARTUM_ALERT_THRESHOLDS, POSTPARTUM_VALIDATION_RANGES } from '../../ranges/postpartum';
import { RISK_SCORE } from '../../ranges/riskScore';
import { RISK_FIELD_IDS } from '../../alerts/riskScore';
import { LABOUR_RISK_MAP } from '../labourRiskMap';
import { POSTPARTUM_NEWBORN_RISK_MAP, POSTPARTUM_RISK_MAP, POSTPARTUM_WOMAN_RISK_MAP } from '../postpartumRiskMap';
import {
  ALL_RISK_FIELD_IDS,
  ALL_RISK_MAP,
  POSTPARTUM_RISK_FIELD_IDS,
  findRiskEntry,
  getRiskConceptKey,
  getRiskMap,
} from '../riskMaps';

// Android RiskConcepts.kt (whitelabel-master 4a010a3), literal, by PartogramConstants.Params name.
const STAGE_1_2_CONCEPTS = [
  'COMPANION', 'PAIN_RELIEF', 'ORAL_FLUID', 'POSTURE', 'BASELINE_FHR', 'FHR_DEC', 'AMNIOTIC_FLUID', 'FETAL_POSITION',
  'CAPUT', 'MOULDING', 'PULSE', 'SYSTOLIC_BP', 'DIASTOLIC_BP', 'TEMPERATURE', 'URINE_PROTEIN', 'URINE_ACETONE',
  'CONTRACTION_PER_10_MIN', 'DURATION_OF_CONTRACTION',
];
const STAGE_3_WOMAN = [
  'PULSE', 'SYSTOLIC_BP', 'DIASTOLIC_BP', 'TEMPERATURE', 'RESPIRATORY_RATE_MOTHER', 'BLOOD_LOSS_MOTHER',
  'UTERUS_CONTRACTED_MOTHER', 'URINE_PASSED_MOTHER', 'HEMATOMA_MOTHER', 'ONGOING_COMPLICATIONS_MOTHER',
  'ASSESSMENT_MOTHER', 'PLAN_MOTHER',
];
const STAGE_3_NEWBORN = [
  'GRUNTING_NEWBORN', 'CHEST_INDRAWING_NEWBORN', 'FAST_BREATHING_NEWBORN', 'RESPIRATORY_RATE_NEWBORN', 'SPO2_NEWBORN',
  'FEET_WARM_NEWBORN', 'TEMPERATURE_NEWBORN', 'SKIN_COLOR_NEWBORN', 'UC_OOZING_NEWBORN', 'SUCKING_FEEDING_NEWBORN',
  'ONGOING_COMPLICATIONS_NEWBORN', 'ASSESSMENT_NEWBORN', 'PLAN_NEWBORN',
];

// Android Params name -> the mobile concept constant holding the same uuid (mobile parity test proves the uuids).
// ASSESSMENT_MOTHER has ASSESSMENT's uuid (Params 95 = 82); RESPIRATORY_RATE_MOTHER's uuid is mobile RESPIRATORY.
const APP_CONSTANT: Record<string, string> = {
  COMPANION: 'COMPANION', PAIN_RELIEF: 'PAIN_RELIEF', ORAL_FLUID: 'ORAL_FLUID', POSTURE: 'POSTURE',
  BASELINE_FHR: 'BASELINE_FHR', FHR_DEC: 'FHR_DECELERATION', AMNIOTIC_FLUID: 'AMNIOTIC_FLUID',
  FETAL_POSITION: 'FETAL_POSITION', CAPUT: 'CAPUT', MOULDING: 'MOULDING', PULSE: 'PULSE', SYSTOLIC_BP: 'SYSTOLIC_BP',
  DIASTOLIC_BP: 'DIASTOLIC_BP', TEMPERATURE: 'TEMPERATURE', URINE_PROTEIN: 'URINE_PROTEIN', URINE_ACETONE: 'URINE_ACETONE',
  CONTRACTION_PER_10_MIN: 'CONTRACTIONS_PER_10MIN', DURATION_OF_CONTRACTION: 'DURATION_OF_CONTRACTION',
  RESPIRATORY_RATE_MOTHER: 'RESPIRATORY', BLOOD_LOSS_MOTHER: 'BLOOD_LOSS_MOTHER',
  UTERUS_CONTRACTED_MOTHER: 'UTERUS_CONTRACTED_MOTHER', URINE_PASSED_MOTHER: 'URINE_PASSED_MOTHER',
  HEMATOMA_MOTHER: 'HEMATOMA_MOTHER', ONGOING_COMPLICATIONS_MOTHER: 'ONGOING_COMPLICATIONS_MOTHER',
  ASSESSMENT_MOTHER: 'ASSESSMENT', PLAN_MOTHER: 'PLAN_MOTHER', GRUNTING_NEWBORN: 'GRUNTING_NEWBORN',
  CHEST_INDRAWING_NEWBORN: 'CHEST_INDRAWING_NEWBORN', FAST_BREATHING_NEWBORN: 'FAST_BREATHING_NEWBORN',
  RESPIRATORY_RATE_NEWBORN: 'RESPIRATORY_RATE_NEWBORN', SPO2_NEWBORN: 'SPO2_NEWBORN', FEET_WARM_NEWBORN: 'FEET_WARM_NEWBORN',
  TEMPERATURE_NEWBORN: 'TEMPERATURE_NEWBORN', SKIN_COLOR_NEWBORN: 'SKIN_COLOR_NEWBORN', UC_OOZING_NEWBORN: 'UC_OOZING_NEWBORN',
  SUCKING_FEEDING_NEWBORN: 'SUCKING_FEEDING_NEWBORN', ONGOING_COMPLICATIONS_NEWBORN: 'ONGOING_COMPLICATIONS_NEWBORN',
  ASSESSMENT_NEWBORN: 'ASSESSMENT_NEWBORN', PLAN_NEWBORN: 'PLAN_NEWBORN',
};
const keys = (names: string[]) => names.map((name) => APP_CONSTANT[name]);

describe('risk maps (Stages 1 + 2 shared, Stage 4 its own)', () => {
  it('Stage 1/2 map = Android STAGE_1_2_CONCEPTS, in order', () => {
    expect(LABOUR_RISK_MAP.map((e) => e.conceptKey)).toEqual(keys(STAGE_1_2_CONCEPTS));
    expect(RISK_FIELD_IDS).toEqual(LABOUR_RISK_MAP.map((e) => e.fieldId));
  });

  it('Stage 4 woman section = Android STAGE_3_WOMAN; newborn section = STAGE_3_NEWBORN; kept apart', () => {
    expect(POSTPARTUM_WOMAN_RISK_MAP.map((e) => e.conceptKey)).toEqual(keys(STAGE_3_WOMAN));
    expect(POSTPARTUM_NEWBORN_RISK_MAP.map((e) => e.conceptKey)).toEqual(keys(STAGE_3_NEWBORN));
    expect(POSTPARTUM_RISK_MAP[POSTPARTUM_SECTION_ID.WOMAN_MONITORING]).toBe(POSTPARTUM_WOMAN_RISK_MAP);
    expect(POSTPARTUM_RISK_MAP[POSTPARTUM_SECTION_ID.NEWBORN_MONITORING]).toBe(POSTPARTUM_NEWBORN_RISK_MAP);
    expect(Object.keys(POSTPARTUM_RISK_MAP)).toHaveLength(2);
    expect(new Set(POSTPARTUM_WOMAN_RISK_MAP.map((e) => e.section))).toEqual(new Set([POSTPARTUM_SECTION_ID.WOMAN_MONITORING]));
    expect(new Set(POSTPARTUM_NEWBORN_RISK_MAP.map((e) => e.section))).toEqual(new Set([POSTPARTUM_SECTION_ID.NEWBORN_MONITORING]));
    for (const e of [...POSTPARTUM_WOMAN_RISK_MAP, ...POSTPARTUM_NEWBORN_RISK_MAP]) expect(e.stages).toEqual([STAGE.STAGE4]);
  });

  it('the score counts Android ALL_RISK_CONCEPTS: the union, each concept once (39)', () => {
    const union = [...new Set(keys([...STAGE_1_2_CONCEPTS, ...STAGE_3_WOMAN, ...STAGE_3_NEWBORN]))];
    expect(ALL_RISK_MAP.map((e) => e.conceptKey)).toEqual(union);
    expect(union).toHaveLength(39);
    expect(new Set(ALL_RISK_FIELD_IDS).size).toBe(39);
    expect(POSTPARTUM_RISK_FIELD_IDS).toHaveLength(25);
  });

  it('the mother pulse, BP, temperature and assessment reuse the Stage 1/2 field and concept', () => {
    const shared = POSTPARTUM_WOMAN_RISK_MAP.filter((e) => LABOUR_RISK_MAP.some((l) => l.fieldId === e.fieldId));
    expect(shared.map((e) => e.conceptKey)).toEqual(['PULSE', 'SYSTOLIC_BP', 'DIASTOLIC_BP', 'TEMPERATURE']);
    const assessment = POSTPARTUM_WOMAN_RISK_MAP.find((e) => e.conceptKey === 'ASSESSMENT');
    expect(assessment?.fieldId).toBe('assessment');
    // Each shared field has the same weight and group in both maps, so which entry the union keeps is irrelevant.
    for (const e of shared) {
      const labour = LABOUR_RISK_MAP.find((l) => l.fieldId === e.fieldId);
      expect([e.weight, e.group]).toEqual([labour?.weight, labour?.group]);
    }
  });

  it('getRiskMap: Stage 1 and Stage 2 resolve to the identical table; Stage 4 to its own', () => {
    expect(getRiskMap(STAGE.STAGE1)).toBe(LABOUR_RISK_MAP);
    expect(getRiskMap(STAGE.STAGE2)).toBe(LABOUR_RISK_MAP);
    expect(getRiskMap(STAGE.STAGE2)).toBe(getRiskMap(STAGE.STAGE1));
    expect(getRiskMap(STAGE.STAGE4)).toEqual([...POSTPARTUM_WOMAN_RISK_MAP, ...POSTPARTUM_NEWBORN_RISK_MAP]);
    expect(getRiskMap(STAGE.STAGE4)).toBe(getRiskMap(STAGE.STAGE4));
    expect(() => getRiskMap('stage3' as StageId)).toThrow(RangeError);
  });

  it('weights are data: every entry adds RISK_SCORE.redObs (1); only Systolic + Diastolic form a group', () => {
    expect(RISK_SCORE.redObs).toBe(1);
    expect(RISK_SCORE.cervixStalled).toBe(2);
    for (const e of ALL_RISK_MAP) expect(e.weight).toBe('redObs');
    const grouped = [...LABOUR_RISK_MAP, ...getRiskMap(STAGE.STAGE4)].filter((e) => e.group).map((e) => [e.fieldId, e.group]);
    expect(grouped).toEqual([
      ['systolicBp', RISK_GROUP.BLOOD_PRESSURE],
      ['diastolicBp', RISK_GROUP.BLOOD_PRESSURE],
      ['systolicBp', RISK_GROUP.BLOOD_PRESSURE],
      ['diastolicBp', RISK_GROUP.BLOOD_PRESSURE],
    ]);
  });

  it('Stage 4 red rules, literal from getStage3AlertName (4a010a3)', () => {
    const rules = getRiskMap(STAGE.STAGE4).map((e) => [e.fieldId, e.redRule]);
    const int = (thresholdId: string) => ({ kind: 'threshold', thresholdId, parse: 'int' });
    const double = (thresholdId: string) => ({ kind: 'threshold', thresholdId, parse: 'double' });
    const yes = { kind: 'redAnswers', values: ['Y', 'YES'] };
    const no = { kind: 'redAnswers', values: ['N', 'NO'] };
    expect(rules).toEqual([
      ['pulse', int('pulse')],
      ['systolicBp', int('systolicBp')],
      ['diastolicBp', int('diastolicBp')],
      ['temperature', double('temperature')],
      ['womanRespiratoryRate', int('womanRespiratoryRate')],
      ['womanBloodLoss', int('womanBloodLoss')],
      ['womanUterusContracted', no],
      ['womanUrinePassedIn2Hours', no],
      ['womanHematoma', yes],
      ['womanComplicationSigns', { kind: 'ongoingComplication' }],
      ['assessment', { kind: 'neverCoded' }],
      ['womanPlan', { kind: 'neverCoded' }],
      ['newbornGrunting', yes],
      ['newbornChestIndrawing', yes],
      ['newbornFastBreathing', yes],
      ['newbornRespiratoryRate', int('newbornRespiratoryRate')],
      ['newbornSpo2', int('newbornSpo2')],
      ['newbornFeetWarm', no],
      ['newbornTemperature', double('newbornTemperature')],
      ['newbornSkinCyanosed', yes],
      ['newbornUmbilicalCordOozing', yes],
      ['newbornSucklingFeeding', { kind: 'redAnswers', values: ['N'] }],
      ['newbornComplicationSigns', { kind: 'ongoingComplication' }],
      ['newbornAssessment', { kind: 'neverCoded' }],
      ['newbornPlan', { kind: 'neverCoded' }],
    ]);
  });

  it('Stage 4 numbers, literal from Android (alert bounds and ValidationConstants)', () => {
    const bounds = Object.fromEntries(
      Object.entries(POSTPARTUM_ALERT_THRESHOLDS).map(([id, { androidSource: _source, ...b }]) => [id, b]),
    );
    expect(bounds).toEqual({
      pulse: { below: 60, atOrAbove: 120 },
      systolicBp: { below: 80, atOrAbove: 140 },
      diastolicBp: { atOrAbove: 90 },
      temperature: { below: 95, atOrAbove: 99.5 },
      womanRespiratoryRate: { above: 30 },
      womanBloodLoss: { atOrAbove: 500 },
      newbornRespiratoryRate: { above: 60 },
      newbornSpo2: { below: 92 },
      newbornTemperature: { below: 97.7, above: 99.5 },
    });
    const ranges = Object.fromEntries(
      Object.entries(POSTPARTUM_VALIDATION_RANGES).map(([id, r]) => [id, [r.min, r.max, r.unit, r.checkedOn]]),
    );
    expect(ranges).toEqual({
      pulse: [30, 250, 'bpm', 'save'],
      systolicBp: [30, 300, 'mmHg', 'save'],
      diastolicBp: [20, 180, 'mmHg', 'save'],
      temperature: [89.6, 109.0, 'degF', 'save'],
      womanRespiratoryRate: [10, 80, 'breathsPerMin', 'save'],
      womanBloodLoss: [0, 3000, 'ml', 'save'],
      newbornRespiratoryRate: [10, 98, 'breathsPerMin', 'save'],
      newbornSpo2: [30, 100, 'percent', 'save'],
      newbornTemperature: [89.6, 109.0, 'degF', 'save'],
    });
    // Every red bound can be reached inside its validation range (else it could never fire).
    for (const [id, t] of Object.entries(POSTPARTUM_ALERT_THRESHOLDS)) {
      const r = POSTPARTUM_VALIDATION_RANGES[id as keyof typeof POSTPARTUM_VALIDATION_RANGES];
      for (const value of [t.below, t.atOrAbove, t.above].filter((v): v is number => v !== undefined)) {
        expect([id, value >= r.min && value <= r.max]).toEqual([id, true]);
      }
    }
  });

  it('every entry cites Android, and every map is frozen', () => {
    for (const e of ALL_RISK_MAP) {
      expect(e.androidAlertSource).toMatch(/^PartogramAlertEngine\.java:\d+/);
      expect(e.androidRiskSource).toMatch(/^RiskConcepts\.kt:\d+$/);
    }
    for (const data of [LABOUR_RISK_MAP, POSTPARTUM_RISK_MAP, POSTPARTUM_WOMAN_RISK_MAP, ALL_RISK_MAP, ALL_RISK_FIELD_IDS]) {
      expect(Object.isFrozen(data)).toBe(true);
    }
    expect(Object.isFrozen(LABOUR_RISK_MAP[0])).toBe(true);
    expect(Object.isFrozen(POSTPARTUM_ALERT_THRESHOLDS.pulse)).toBe(true);
  });

  it('getRiskConceptKey and findRiskEntry', () => {
    expect(getRiskConceptKey('pulse')).toBe('PULSE');
    expect(getRiskConceptKey('newbornSpo2')).toBe('SPO2_NEWBORN');
    expect(getRiskConceptKey('womanRespiratoryRate')).toBe('RESPIRATORY');
    expect(() => getRiskConceptKey('cervix')).toThrow(RangeError);
    expect(findRiskEntry('womanHematoma')?.section).toBe(POSTPARTUM_SECTION_ID.WOMAN_MONITORING);
    expect(findRiskEntry('supervisorDoctor')).toBeNull();
  });
});
