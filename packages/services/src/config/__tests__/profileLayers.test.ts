import { describe, it, expect, vi } from 'vitest';

// Non-empty client profiles (the real ones are empty = Android) to prove the three-layer order
// through the whole resolver: server config > client profile > Android base, per field and bound.
vi.mock('../../../../clinical-rules/src/ranges/clientProfiles', () => ({
  RANGE_PROFILE_DATA: { default: { pulse: { min: 40 } }, nepal: {} },
  ALERT_PROFILE_DATA: { default: { pulse: { below: 55 } }, nepal: {} },
  RISK_PROFILE_DATA: { default: { highAbove: 4 }, nepal: {} },
}));

const { OPTIONS, SIGNED_OFF, field, resolved, serverDoc } = await import('./testDocs');

const pulseRange = (min: number) => ({ min, max: 250, unit: 'bpm', decimals: 0 });

/** The example with no pulse numbers, like the app's own fallback: only what the server sends is layer 3. */
const withoutPulseNumbers = () =>
  serverDoc((doc) => {
    for (const stage of ['stage1', 'stage2'] as const) {
      delete field(doc, stage, 'pulse').validation;
      delete field(doc, stage, 'pulse').alert;
    }
  });

describe('the client profile (layer 2) in a resolved config', () => {
  it('is what the fallback alone runs on', () => {
    const { config } = resolved(null);
    expect(config.ranges.stage1.pulse).toMatchObject({ min: 40, max: 250 });
    expect(config.alerts.stage1.pulse).toMatchObject({ below: 55, atOrAbove: 120 });
    expect(config.riskScore).toMatchObject({ highAbove: 4, mediumFrom: 0.5 });
  });

  it('a server value equal to the profile is not an override, signed off or not', () => {
    const sent = {
      schemaVersion: 1,
      configVersion: 6,
      screens: { stage1: { fields: [{ key: 'pulse', validation: pulseRange(40), alert: { min: 55, minInclusive: true, max: 120, maxInclusive: false } }] } },
      riskScore: { highAbove: 4 },
    };
    for (const options of [OPTIONS, SIGNED_OFF]) {
      const result = resolved(sent, { ...options, fallback: withoutPulseNumbers() });
      expect(result.issues).toEqual([]);
      expect(result.config.ranges.stage1.pulse.min).toBe(40);
    }
  });
});

describe('the server (layer 3) over the profile', () => {
  it('waits for clinical sign-off while it is off, keeping the profile', () => {
    const result = resolved(serverDoc((doc) => (field(doc, 'stage1', 'pulse').validation = pulseRange(30))));
    expect(result.issues).toContainEqual({ kind: 'notApplied', path: 'stage1.pulse', reason: 'awaitingClinicalSignOff' });
    expect(result.config.ranges.stage1.pulse.min).toBe(40);
  });

  it('once signed off, wins per bound, even when it sets a bound back to the Android base', () => {
    const fallback = withoutPulseNumbers();
    const sent = {
      schemaVersion: 1,
      configVersion: 6,
      screens: { stage1: { fields: [{ key: 'pulse', validation: { min: 30, unit: 'bpm', decimals: 0 }, alert: { max: 130, maxInclusive: false } }] } },
    };
    const result = resolved(sent, { ...SIGNED_OFF, fallback });
    expect(result.issues).toEqual([]);
    expect(result.config.ranges.stage1.pulse).toMatchObject({ min: 30, max: 250 });
    expect(result.config.alerts.stage1.pulse).toMatchObject({ below: 55, atOrAbove: 130 });
    expect(result.config.ranges.stage2.pulse.min).toBe(40);
    expect(result.config.alerts.stage2.pulse.below).toBe(55);
  });
});
