import { describe, it, expect } from 'vitest';
import { getAlertCode } from '../../alerts/alertCode';
import { computeVisitRisk } from '../../alerts/riskScore';
import { FIELD_ID } from '../../constants';
import { ALERT_PROFILES, ALERT_THRESHOLDS, getAlertThresholds } from '../alertThresholds';
import { getValidationRanges } from '../rangeProfiles';
import { resolveAlertTable } from '../resolveAlerts';
import { resolveRangeTable } from '../resolveRanges';
import { resolveRiskScore } from '../resolveRiskScore';
import { RISK_PROFILES, RISK_SCORE, getRiskScore } from '../riskScore';
import type { AlertThresholdId } from '../types';

const ranges = getValidationRanges('default');

describe('client profiles (layer 2)', () => {
  it('are empty today, so every profile equals the Android base', () => {
    expect(ALERT_PROFILES).toEqual({ default: {}, nepal: {} });
    expect(RISK_PROFILES).toEqual({ default: {}, nepal: {} });
    for (const profile of ['default', 'nepal'] as const) {
      expect(getAlertThresholds(profile)).toEqual(ALERT_THRESHOLDS);
      expect(getRiskScore(profile)).toEqual(RISK_SCORE);
    }
  });

  it('give the same alert code with or without a source, for every value of every threshold field', () => {
    for (const id of Object.keys(ALERT_THRESHOLDS) as AlertThresholdId[]) {
      for (let value = 0; value <= 300; value += 0.5) {
        expect(getAlertCode(id, String(value), 'default')).toBe(getAlertCode(id, String(value)));
      }
    }
  });
});

describe('resolveRangeTable: unit and decimals', () => {
  it('does not use an override sent in another unit', () => {
    const result = resolveRangeTable('default', { temperature: { min: 32, max: 42.5, unit: 'degC', decimals: 1 } });
    expect(result.table.temperature).toEqual(ranges.temperature);
    expect(result.issues).toEqual([{ kind: 'unitMismatch', id: 'temperature', sent: 'degC', expected: 'degF' }]);
  });

  it('does not use an override sent with other decimals', () => {
    const result = resolveRangeTable('default', { pulse: { min: 40, max: 200, unit: 'bpm', decimals: 1 } });
    expect(result.table.pulse).toEqual(ranges.pulse);
    expect(result.issues).toEqual([{ kind: 'decimalsMismatch', id: 'pulse', sent: 1, expected: 0 }]);
  });

  it('uses an override in the same unit and decimals', () => {
    const result = resolveRangeTable('default', { temperature: { min: 90, max: 108, unit: 'degF', decimals: 1 } });
    expect(result.issues).toEqual([]);
    expect(result.table.temperature).toMatchObject({ min: 90, max: 108, unit: 'degF' });
  });
});

describe('resolveAlertTable (layer 3)', () => {
  it('is the profile table when nothing is sent', () => {
    const result = resolveAlertTable('default', {}, ranges);
    expect(result.issues).toEqual([]);
    expect(result.table).toEqual(ALERT_THRESHOLDS);
  });

  it('changes the number of a bound the threshold already has, keeping the comparison', () => {
    const result = resolveAlertTable('default', { pulse: { atOrAbove: 130 } }, ranges);
    expect(result.issues).toEqual([]);
    expect(result.table.pulse).toMatchObject({ below: 60, atOrAbove: 130 });
    expect(getAlertCode(FIELD_ID.PULSE, '125')).toBe('R');
    expect(getAlertCode(FIELD_ID.PULSE, '125', result.table)).toBe('G');
  });

  it('never adds a bound Android does not have', () => {
    const result = resolveAlertTable('default', { pulse: { above: 150 } }, ranges);
    expect(result.issues).toEqual([{ kind: 'unknownBound', id: 'pulse', bound: 'above' }]);
    expect(result.table.pulse).toEqual(ALERT_THRESHOLDS.pulse);
  });

  it('keeps an alert enterable: a bound outside the input range is not used', () => {
    const result = resolveAlertTable('default', { pulse: { atOrAbove: 400 } }, ranges);
    expect(result.issues).toEqual([
      { kind: 'outsideInputRange', id: 'pulse', bound: 'atOrAbove', value: 400, range: { min: ranges.pulse.min, max: ranges.pulse.max } },
    ]);
    expect(result.table.pulse).toEqual(ALERT_THRESHOLDS.pulse);
  });

  it('refuses a value with more decimals than the field takes', () => {
    const result = resolveAlertTable('default', { pulse: { below: 55.5 } }, ranges);
    expect(result.issues).toEqual([{ kind: 'invalidValue', id: 'pulse', bound: 'below', value: 55.5 }]);
  });

  it('keeps the profile threshold when the bounds would cross', () => {
    const result = resolveAlertTable('default', { pulse: { below: 125 } }, ranges);
    expect(result.issues).toEqual([{ kind: 'boundsCrossed', id: 'pulse' }]);
    expect(result.table.pulse).toEqual(ALERT_THRESHOLDS.pulse);
  });

  it('refuses a strict bound on the edge of the range, where it could never fire', () => {
    // FHR range 90–220: `below: 90` would never fire (nothing below 90 can be entered).
    const atMin = resolveAlertTable('default', { baselineFhr: { below: 90 } }, ranges);
    expect(atMin.issues).toEqual([
      { kind: 'neverFires', id: 'baselineFhr', bound: 'below', value: 90, range: { min: 90, max: 220 } },
    ]);
    expect(atMin.table.baselineFhr).toEqual(ALERT_THRESHOLDS.baselineFhr);
    // One step inside the range is usable.
    expect(resolveAlertTable('default', { baselineFhr: { below: 91 } }, ranges).table.baselineFhr.below).toBe(91);
    // A bound that includes the edge (`atOrAbove` on the max) can still fire.
    expect(resolveAlertTable('default', { baselineFhr: { atOrAbove: 220 } }, ranges).issues).toEqual([]);
  });

  it('treats a prototype name as an unknown bound', () => {
    const result = resolveAlertTable('default', { pulse: { constructor: 1 } as never }, ranges);
    expect(result.issues).toEqual([{ kind: 'unknownBound', id: 'pulse', bound: 'constructor' }]);
    expect(result.table.pulse).toEqual(ALERT_THRESHOLDS.pulse);
  });

  it('reports a field that has no alert threshold', () => {
    expect(resolveAlertTable('default', { companion: { below: 1 } }, ranges).issues).toEqual([
      { kind: 'unknownAlert', id: 'companion' },
    ]);
  });
});

describe('resolveRiskScore (layer 3)', () => {
  it('is the profile numbers when nothing is sent', () => {
    expect(resolveRiskScore('default', null)).toEqual({ score: RISK_SCORE, issues: [] });
  });

  it('changes the numbers sent, keeping the cervix hour limits', () => {
    const result = resolveRiskScore('default', { redObs: 2, highAbove: 5 });
    expect(result.issues).toEqual([]);
    expect(result.score).toMatchObject({ redObs: 2, highAbove: 5, mediumFrom: 0.5 });
    expect(result.score.cervixLimitHoursByCm).toEqual(RISK_SCORE.cervixLimitHoursByCm);
  });

  it('refuses negative or non-finite numbers and unknown keys', () => {
    const result = resolveRiskScore('default', { redObs: -1, cervixStalled: Number.NaN, weight: 3 } as never);
    expect(result.issues).toEqual([
      { kind: 'invalidValue', key: 'redObs', value: -1 },
      { kind: 'invalidValue', key: 'cervixStalled', value: Number.NaN },
      { kind: 'unknownRiskKey', key: 'weight' },
    ]);
    expect(result.score).toEqual(RISK_SCORE);
  });

  it('keeps both cut-offs when they would cross', () => {
    const result = resolveRiskScore('default', { mediumFrom: 4 });
    expect(result.issues).toEqual([{ kind: 'cutOffsCrossed', mediumFrom: 4, highAbove: 3.5 }]);
    expect(result.score).toMatchObject({ mediumFrom: 0.5, highAbove: 3.5 });
  });

  it('feeds computeVisitRisk, which gives the same score without it', () => {
    const latest = [{ fieldId: FIELD_ID.PULSE, comment: 'R' }, { fieldId: FIELD_ID.COMPANION, comment: 'R' }];
    expect(computeVisitRisk(latest, [], true, 0)).toBe(computeVisitRisk(latest, [], true, 0, RISK_SCORE));
    expect(computeVisitRisk(latest, [], true, 0, resolveRiskScore('default', { redObs: 2 }).score)).toBe(
      2 * computeVisitRisk(latest, [], true, 0),
    );
  });
});
