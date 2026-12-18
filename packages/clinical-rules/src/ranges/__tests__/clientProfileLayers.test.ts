import { describe, it, expect, vi } from 'vitest';

// Non-empty client profiles (the real ones are empty = Android), to prove the three-layer order:
// server config > client profile > Android base, per field and per bound.
vi.mock('../clientProfiles', () => ({
  RANGE_PROFILE_DATA: { default: { pulse: { min: 40 } }, nepal: {} },
  ALERT_PROFILE_DATA: { default: { pulse: { below: 55 } }, nepal: {} },
  RISK_PROFILE_DATA: { default: { highAbove: 4 }, nepal: {} },
}));

const { BASE_RANGES } = await import('../baseRanges');
const { ALERT_THRESHOLDS, getAlertThresholds } = await import('../alertThresholds');
const { getValidationRanges } = await import('../rangeProfiles');
const { resolveAlertTable } = await import('../resolveAlerts');
const { resolveRangeTable } = await import('../resolveRanges');
const { resolveRiskScore } = await import('../resolveRiskScore');
const { RISK_SCORE, getRiskScore } = await import('../riskScore');

describe('layer 2 (client profile) over layer 1 (Android base)', () => {
  it('changes only the bound the profile lists, only for that client', () => {
    expect(getValidationRanges('default').pulse).toMatchObject({ min: 40, max: BASE_RANGES.pulse.max });
    expect(getValidationRanges('nepal').pulse).toEqual(BASE_RANGES.pulse);
    expect(getAlertThresholds('default').pulse).toMatchObject({ below: 55, atOrAbove: ALERT_THRESHOLDS.pulse.atOrAbove });
    expect(getAlertThresholds('nepal').pulse).toEqual(ALERT_THRESHOLDS.pulse);
    expect(getRiskScore('default')).toMatchObject({ highAbove: 4, mediumFrom: RISK_SCORE.mediumFrom });
    expect(getRiskScore('nepal')).toEqual(RISK_SCORE);
  });
});

describe('layer 3 (server) over layer 2 and layer 1', () => {
  it('ranges: the server bound wins, the bound it leaves out comes from the profile', () => {
    const { table, issues } = resolveRangeTable('default', { pulse: { max: 200, unit: 'bpm', decimals: 0 } });
    expect(issues).toEqual([]);
    expect(table.pulse).toMatchObject({ min: 40, max: 200 });
  });

  it('ranges: a server bound may set a value back to the Android base, over the profile', () => {
    expect(resolveRangeTable('default', { pulse: { min: 30, unit: 'bpm', decimals: 0 } }).table.pulse.min).toBe(30);
  });

  it('alerts: the server bound wins, the other bound comes from the profile', () => {
    const { table, issues } = resolveAlertTable('default', { pulse: { atOrAbove: 130 } }, getValidationRanges('default'));
    expect(issues).toEqual([]);
    expect(table.pulse).toMatchObject({ below: 55, atOrAbove: 130 });
  });

  it('risk: the server number wins, the others come from the profile, then the base', () => {
    const { score, issues } = resolveRiskScore('default', { mediumFrom: 1 });
    expect(issues).toEqual([]);
    expect(score).toMatchObject({ mediumFrom: 1, highAbove: 4, redObs: RISK_SCORE.redObs });
  });
});
