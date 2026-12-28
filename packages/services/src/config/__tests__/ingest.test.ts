import { describe, expect, it } from 'vitest';
import { ingestServerDocument } from '../ingest';
import { alertBounds } from '../ranges';

describe('ingestServerDocument', () => {
  it('reads `version` as configVersion, and keeps configVersion when both are sent', () => {
    expect(ingestServerDocument({ version: 3 })).toEqual({ configVersion: 3 });
    expect(ingestServerDocument({ version: 3, configVersion: 7 })).toMatchObject({ configVersion: 7 });
  });

  it('lifts nested children beside their parent, at any depth, without changing what was sent', () => {
    const sent = { screens: { stage3: { sections: [{ key: 's', fields: [
      { key: 'a', options: [{ value: 'Yes', children: [{ key: 'b', options: [{ value: 'Other', children: [{ key: 'c' }] }] }] }] },
      { key: 'd' },
    ] }] } } };
    const before = JSON.stringify(sent);
    const { screens } = ingestServerDocument(sent) as typeof sent;
    expect(screens.stage3.sections[0].fields.map((field) => field.key)).toEqual(['a', 'b', 'c', 'd']);
    expect(JSON.stringify(screens)).not.toContain('children');
    expect(screens.stage3.sections[0].fields).toMatchObject([
      { key: 'a' },
      { key: 'b', shownWhen: [{ field: 'a', option: 'Yes' }] },
      { key: 'c', shownWhen: [{ field: 'b', option: 'Other' }] },
      { key: 'd' },
    ]);
    expect(JSON.stringify(sent)).toBe(before);
  });

  it('keeps one field with two links when two options reveal it, and drops a sent `shownWhen`', () => {
    const child = { key: 'b', shownWhen: [{ field: 'x', option: 'y' }] };
    const fields = [{ key: 'a', shownWhen: [{ field: 'z', option: 'y' }], options: [{ value: '1', children: [child] }, { value: '2', children: [child] }] }];
    const out = ingestServerDocument({ screens: { stage1: { fields } } }) as { screens: { stage1: { fields: unknown[] } } };
    expect(out.screens.stage1.fields).toEqual([
      { key: 'a', options: [{ value: '1' }, { value: '2' }] },
      { key: 'b', shownWhen: [{ field: 'a', option: '1' }, { field: 'a', option: '2' }] },
    ]);
  });

  it('passes anything that is not a document through', () => {
    for (const value of [null, 'text', [], { screens: null }]) expect(ingestServerDocument(value)).toEqual(value);
  });
});

describe('alertBounds', () => {
  it.each([
    [{ min: 60, minInclusive: true, max: 120, maxInclusive: false }, { below: 60, atOrAbove: 120 }],
    [{ min: 60, minInclusive: false, max: 30, maxInclusive: true }, { atOrBelow: 60, above: 30 }],
    [{ min: 60, max: 120 }, { below: 60, atOrAbove: 120 }],
    [{}, {}],
  ])('%j is %j', (alert, bounds) => expect(alertBounds(alert)).toEqual(bounds));
});
