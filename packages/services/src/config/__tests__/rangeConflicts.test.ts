import { describe, it, expect } from 'vitest';
import type { PublishedConfig } from '@ezazi/schemas';
import example from '@ezazi/schemas/examples/publishedConfig.example.json';
import { SIGNED_OFF, field, resolved, serverDoc } from './testDocs';

// `infusionRate` is one clinical range sent from two places on a stage: oxytocin and IV fluids.
const rate = (doc: PublishedConfig, parent: 'oxytocin' | 'ivFluids') =>
  field(doc, 'stage1', parent).inputs!.find((input) => input.key === 'infusionRate')!;
const CHANGED = { min: 10, max: 50, unit: 'dropsPerMin', decimals: 0 };

describe('a range sent from two places', () => {
  it.each(['oxytocin', 'ivFluids'] as const)('is dropped when only %s changes it and the other place sends the code value', (changed) => {
    const result = resolved(serverDoc((doc) => (rate(doc, changed).validation = CHANGED)), SIGNED_OFF);
    expect(result.issues).toEqual([{ kind: 'conflictingRange', stage: 'stage1', id: 'infusionRate' }]);
    expect(result.config.ranges.stage1.infusionRate).toMatchObject({ min: 5, max: 60 });
  });

  it('is applied when both places send the same change', () => {
    const result = resolved(
      serverDoc((doc) => ((rate(doc, 'oxytocin').validation = CHANGED), (rate(doc, 'ivFluids').validation = CHANGED))),
      SIGNED_OFF,
    );
    expect(result.issues).toEqual([]);
    expect(result.config.ranges.stage1.infusionRate).toMatchObject({ min: 10, max: 50 });
  });

  it('is applied when it is sent from one place and the other sends no numbers (as the app fallback carries none)', () => {
    const fallback = structuredClone(example) as unknown as PublishedConfig;
    for (const parent of ['oxytocin', 'ivFluids'] as const) rate(fallback, parent).validation = { unit: 'dropsPerMin' };
    const sent = { schemaVersion: 1, configVersion: 2, screens: { stage1: { fields: [{ key: 'oxytocin', inputs: [{ key: 'infusionRate', validation: CHANGED }] }] } } };
    const result = resolved(sent, { ...SIGNED_OFF, fallback });
    expect(result.issues).toEqual([]);
    expect(result.config.ranges.stage1.infusionRate).toMatchObject({ min: 10, max: 50 });
  });

  it('two places asking for the same effective range do not conflict, even written differently', () => {
    const result = resolved(
      serverDoc((doc) => {
        rate(doc, 'oxytocin').validation = { min: 10, max: 60, unit: 'dropsPerMin', decimals: 0 };
        rate(doc, 'ivFluids').validation = { min: 10, max: null, unit: 'dropsPerMin', decimals: 0 };
      }),
      SIGNED_OFF,
    );
    expect(result.issues).toEqual([]);
    expect(result.config.ranges.stage1.infusionRate).toMatchObject({ min: 10, max: 60 });
  });
});
