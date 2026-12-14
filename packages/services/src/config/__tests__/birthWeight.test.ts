import { describe, it, expect } from 'vitest';
import { BIRTH_WEIGHT_PATH } from '../birthWeight';
import { SIGNED_OFF, OPTIONS, resolved, sectionField, serverDoc } from './testDocs';
import type { PublishedConfig } from '@ezazi/schemas';

const weight = (doc: PublishedConfig) => sectionField(doc, 'stage3', 'newbornDetails', 'birthWeight');
const withBounds = (validation: Record<string, unknown> | undefined) =>
  serverDoc((doc) => {
    weight(doc).validation = validation as never;
  });
const bounds = (sent: unknown, options = OPTIONS) => resolved(sent, options).config.birthWeight;

describe('birth weight bounds come from the admin only', () => {
  it('has no range with no server document, and with a document that sends none', () => {
    expect(BIRTH_WEIGHT_PATH).toBe('stage3.newbornDetails.birthWeight');
    expect(bounds(null)).toEqual({});
    expect(bounds(withBounds(undefined))).toEqual({});
  });

  it('applies min only, max only and both, and logs nothing as ignored', () => {
    expect(bounds(withBounds({ min: 300 }))).toEqual({ min: 300 });
    expect(bounds(withBounds({ max: 7000 }))).toEqual({ max: 7000 });
    const both = resolved(withBounds({ min: 300, max: 7000, unit: 'g' }));
    expect(both.config.birthWeight).toEqual({ min: 300, max: 7000 });
    expect(both.issues.filter((issue) => issue.kind === 'notApplied')).toEqual([]);
    expect(both.issues.filter((issue) => issue.kind === 'birthWeightBound')).toEqual([]);
  });

  it('applies while the clinical sign-off switch is off, and the same when it is on', () => {
    const doc = withBounds({ min: 300, max: 7000 });
    expect(bounds(doc, OPTIONS)).toEqual({ min: 300, max: 7000 });
    expect(bounds(doc, SIGNED_OFF)).toEqual({ min: 300, max: 7000 });
  });

  it('is the same for the Nepal and the default profile', () => {
    const doc = withBounds({ min: 300, max: 7000 });
    expect(bounds(doc, { ...OPTIONS, profile: 'nepal' })).toEqual(bounds(doc, OPTIONS));
  });

  it('drops a bound that is not whole grams, or outside 0..99999, only itself, and does not reject', () => {
    const result = resolved(withBounds({ min: 300.5, max: 7000 }));
    expect(result.config.birthWeight).toEqual({ max: 7000 });
    expect(result.issues).toContainEqual({ kind: 'birthWeightBound', issue: { kind: 'notWholeNumber', bound: 'min' } });
    const outer = resolved(withBounds({ min: 300, max: 100000 }));
    expect(outer.config.birthWeight).toEqual({ min: 300 });
    expect(outer.issues).toContainEqual({ kind: 'birthWeightBound', issue: { kind: 'outsideOuterLimit', bound: 'max' } });
  });

  it('drops both for a unit that is not grams', () => {
    const result = resolved(withBounds({ min: 3, max: 7, unit: 'kg' }));
    expect(result.config.birthWeight).toEqual({});
    expect(result.issues).toContainEqual({ kind: 'birthWeightBound', issue: { kind: 'unitMismatch' } });
  });

  it('min not below max drops only the birth weight range (both bounds): the document is used, no limit applies', () => {
    const result = resolved(withBounds({ min: 7000, max: 300 }));
    expect(result.issues).toContainEqual({ kind: 'dropped', path: 'stage3.newbornDetails.birthWeight', reason: 'minNotBelowMax' });
    expect(result.config.birthWeight).toEqual({});
  });

  it('min equal to max is dropped the same way', () => {
    const result = resolved(withBounds({ min: 3000, max: 3000 }));
    expect(result.issues).toContainEqual({ kind: 'dropped', path: 'stage3.newbornDetails.birthWeight', reason: 'minNotBelowMax' });
    expect(result.config.birthWeight).toEqual({});
  });
});
