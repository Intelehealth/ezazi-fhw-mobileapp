import { describe, expect, it } from 'vitest';

import { getAlertCode } from '../alertCode';
import { FIELD_ID, STAGE, type FieldId } from '../../constants';
import { getField } from '../../fields/cardFields';
import { ALERT_THRESHOLDS } from '../../ranges/alertThresholds';
import { LABOUR_RISK_MAP } from '../../risk/labourRiskMap';
import { getRiskMap } from '../../risk/riskMaps';

/**
 * One literal parity table per Stage 1/2 field, re-verified against Android
 * `PartogramAlertEngine.getAlertNameUpdated` at whitelabel-master 4a010a3 (lines cited per field;
 * identical to b3ddd15). Written by hand from the Java, independent of the package's data.
 */
interface OptionTable {
  readonly field: FieldId;
  readonly android: string;
  readonly red: readonly string[];
  readonly green: readonly string[];
}

const OPTION_TABLES: readonly OptionTable[] = [
  { field: FIELD_ID.COMPANION, android: '206-212', red: ['N'], green: ['Y', 'D'] },
  { field: FIELD_ID.PAIN_RELIEF, android: '213-219', red: ['N'], green: ['Y', 'D'] },
  { field: FIELD_ID.ORAL_FLUID, android: '220-226', red: ['N'], green: ['Y', 'D'] },
  { field: FIELD_ID.POSTURE, android: '227-233', red: ['SP'], green: ['MO'] },
  { field: FIELD_ID.FHR_DECELERATION, android: '245-252', red: ['L'], green: ['N', 'E', 'V'] },
  // Android: no match ever ("Amniotic fluid meconium" vs "Amniotic Fluid"), so all 'G'. Package deviation
  // (decided 2026-10-23): M+++ and B red, as the branch intends. See the deviation test below.
  { field: FIELD_ID.AMNIOTIC_FLUID, android: '253-262', red: ['M+++', 'B'], green: ['I', 'C', 'M+', 'M++'] },
  { field: FIELD_ID.FETAL_POSITION, android: '263-272', red: ['P', 'T'], green: ['A'] },
  { field: FIELD_ID.CAPUT, android: '273-280', red: ['+++'], green: ['0', '+', '++'] },
  { field: FIELD_ID.MOULDING, android: '281-289', red: ['+++'], green: ['0', '+', '++'] },
  { field: FIELD_ID.URINE_PROTEIN, android: '324-340', red: ['P2+', 'P3+', 'P4+'], green: ['Negative', 'Trace', 'P1+'] },
  { field: FIELD_ID.URINE_ACETONE, android: '341-356', red: ['A2+', 'A3+', 'A4+'], green: ['Negative', 'Trace', 'A1+'] },
];

interface NumberTable {
  readonly field: FieldId;
  readonly android: string;
  readonly red: readonly string[];
  readonly green: readonly string[];
  readonly bounds: Readonly<Record<string, number>>;
}

const NUMBER_TABLES: readonly NumberTable[] = [
  { field: FIELD_ID.BASELINE_FHR, android: '236-244', red: ['109', '160', '161', '0'], green: ['110', '159'], bounds: { below: 110, atOrAbove: 160 } },
  { field: FIELD_ID.PULSE, android: '291-299', red: ['59', '120'], green: ['60', '119'], bounds: { below: 60, atOrAbove: 120 } },
  { field: FIELD_ID.SYSTOLIC_BP, android: '300-306', red: ['79', '140'], green: ['80', '139'], bounds: { below: 80, atOrAbove: 140 } },
  { field: FIELD_ID.DIASTOLIC_BP, android: '307-313', red: ['90', '150'], green: ['89', '20'], bounds: { atOrAbove: 90 } },
  { field: FIELD_ID.TEMPERATURE, android: '314-323', red: ['94.9', '99.5', '104'], green: ['95', '95.0', '99.4'], bounds: { below: 95, atOrAbove: 99.5 } },
  { field: FIELD_ID.CONTRACTIONS_PER_10MIN, android: '358-371', red: ['0', '2', '6'], green: ['3', '5'], bounds: { atOrBelow: 2, above: 5 } },
  { field: FIELD_ID.CONTRACTION_DURATION, android: '372-381', red: ['19', '61'], green: ['20', '60'], bounds: { below: 20, above: 60 } },
];

describe('Stage 1/2 alert codes: parity with getAlertNameUpdated at 4a010a3, one table per field', () => {
  for (const table of OPTION_TABLES) {
    it(`${table.field} (PartogramAlertEngine.java:${table.android})`, () => {
      for (const value of table.red) expect([value, getAlertCode(table.field, value)]).toEqual([value, 'R']);
      for (const value of table.green) expect([value, getAlertCode(table.field, value)]).toEqual([value, 'G']);
      // Every stored option is in the table, and the red ones are exactly the field data's alert options.
      const input = getField(table.field)?.input;
      const options = input?.kind === 'select' ? input.options : [];
      expect(options.map((o) => o.value).sort()).toEqual([...table.red, ...table.green].sort());
      expect(options.filter((o) => o.alert).map((o) => o.value)).toEqual(table.red);
    });
  }

  for (const table of NUMBER_TABLES) {
    it(`${table.field} (PartogramAlertEngine.java:${table.android})`, () => {
      for (const value of table.red) expect([value, getAlertCode(table.field, value)]).toEqual([value, 'R']);
      for (const value of table.green) expect([value, getAlertCode(table.field, value)]).toEqual([value, 'G']);
      const { androidSource, ...bounds } = ALERT_THRESHOLDS[table.field as keyof typeof ALERT_THRESHOLDS];
      expect(bounds).toEqual(table.bounds);
      expect(androidSource).toBe(`PartogramAlertEngine.java:${table.android.split('-')[0]}`);
    });
  }

  it('covers every field of the Stage 1/2 risk map, with the same Android lines', () => {
    const tables = [...OPTION_TABLES, ...NUMBER_TABLES];
    expect(LABOUR_RISK_MAP.map((e) => e.fieldId).sort()).toEqual(tables.map((t) => t.field).sort());
    for (const table of tables) {
      const entry = LABOUR_RISK_MAP.find((e) => e.fieldId === table.field);
      expect(entry?.androidAlertSource).toBe(`PartogramAlertEngine.java:${table.android}`);
      expect(entry?.redRule.kind).toBe(OPTION_TABLES.includes(table as OptionTable) ? 'redOptions' : 'threshold');
    }
  });

  it('Stage 2 uses exactly the Stage 1 table', () => {
    expect(getRiskMap(STAGE.STAGE2)).toBe(getRiskMap(STAGE.STAGE1));
    for (const entry of LABOUR_RISK_MAP) expect(entry.stages).toEqual([STAGE.STAGE1, STAGE.STAGE2]);
  });

  it('reads a temperature as Java Double.parseDouble (fixed 2026-12-14: trimmed, exponent, f/d suffix)', () => {
    // Android parses these and codes them; the package used to read them as "not a number" ('G').
    expect(getAlertCode(FIELD_ID.TEMPERATURE, ' 99.9 ')).toBe('R');
    expect(getAlertCode(FIELD_ID.TEMPERATURE, '9.99e1')).toBe('R');
    expect(getAlertCode(FIELD_ID.TEMPERATURE, '98.6f')).toBe('G');
    expect(getAlertCode(FIELD_ID.TEMPERATURE, '94d')).toBe('R');
    expect(getAlertCode(FIELD_ID.TEMPERATURE, 'NaN')).toBe('G'); // NaN crosses no bound in Java either
    expect(getAlertCode(FIELD_ID.TEMPERATURE, 'abc')).toBe('G'); // Android throws: unchanged deviation
  });
});
