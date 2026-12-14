import { describe, it, expect } from 'vitest';
import example from '@ezazi/schemas/examples/publishedConfig.example.json';
import { OPTIONS, field, resolved, serverDoc } from './testDocs';

const doc = (extra: Record<string, unknown>) => ({ schemaVersion: 1, configVersion: 2, ...extra });

describe('a null the contract has no null for', () => {
  it('takes the fallback value found by the entry key in a keyed list', () => {
    const result = resolved(doc({ screens: { stage1: { fields: [{ key: 'posture', isEnabled: null }] } } }));
    expect(result.issues).toEqual([{ kind: 'nullReplaced', path: expect.stringMatching(/^screens\.stage1\.fields\.\d+\.isEnabled$/) }]);
    expect(result.config.fields['stage1.posture'].isEnabled).toBe(true);
  });

  it('is left out when the fallback has no value there (an optional key): the document is still used', () => {
    const result = resolved(
      doc({ screens: { setup: { fields: [{ key: 'location', validation: null, label: { en: 'Place', hi: null } }] } } }),
    );
    expect(result.issues.map((issue) => issue.kind)).toEqual(['nullDropped', 'nullDropped']);
    expect(result.config.fields['setup.location'].validation).toBeUndefined();
    expect(result.config.fields['setup.location'].label).toEqual({ en: 'Place' });
  });

  it('drops a list entry with a null in a list the server sends whole, never borrowing another entry (languages)', () => {
    const bengali = { ...example.locale.languages[0], code: 'bn', name: null, isDefault: true };
    const result = resolved(doc({ locale: { languages: [bengali] } }));
    expect(result.issues).not.toContainEqual(expect.objectContaining({ kind: 'nullReplaced' }));
    expect(result.issues).toContainEqual({ kind: 'dropped', path: 'locale.languages.0', reason: 'structure' });
    // Nothing usable was left, so the whole list is the app's own (the contract needs one language).
    expect(result.issues).toContainEqual({ kind: 'dropped', path: 'locale.languages', reason: 'structure' });
    expect(result.config.document.locale.languages).toEqual(example.locale.languages);
  });

  it('drops a list entry with a null in a list the server sends whole, never borrowing another entry (medicines)', () => {
    const newDrug = { ...example.masterData.medicines[0], name: 'NewDrug', strength: null };
    const result = resolved(doc({ masterData: { medicines: [example.masterData.medicines[0], newDrug] } }));
    expect(result.issues).toContainEqual({ kind: 'dropped', path: 'masterData.medicines.1', reason: 'structure' });
    expect(result.config.document.masterData.medicines.map((medicine) => medicine.name)).toEqual([example.masterData.medicines[0].name]);
  });

  it('keeps a null where the contract allows one', () => {
    expect(resolved(doc({ riskScore: null })).issues).toEqual([]);
  });
});

describe('hostile keys', () => {
  it('a __proto__ key in the sent JSON pollutes nothing and is not used', () => {
    const sent: unknown = JSON.parse('{"schemaVersion":1,"configVersion":2,"__proto__":{"polluted":true},"features":{"__proto__":{"isEnabled":false}}}');
    const result = resolved(sent);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(result.config.document.features.stage4.isEnabled).toBe(example.features.stage4.isEnabled);
  });
});

describe('the Stage 3 and Stage 4 switches', () => {
  it('Stage 3 is always on: a stage3 switch is unknown to the contract, logged and not used', () => {
    const result = resolved(doc({ features: { stage3: { isEnabled: false } } }));
    expect(result.issues).toEqual([{ kind: 'unknownEntry', path: 'features.stage3' }]);
    expect('stage3' in result.config.document.features).toBe(false);
  });

  it('Stage 4 can be switched off on its own', () => {
    expect(resolved(serverDoc((sent) => (sent.features.stage4.isEnabled = false))).config.document.features.stage4.isEnabled).toBe(false);
  });
});

describe('the server document is not changed by resolving', () => {
  it('a dropped null is dropped from a copy only', () => {
    const sent = serverDoc((d) => ((field(d, 'setup', 'location') as unknown as { validation: null }).validation = null));
    const before = JSON.stringify(sent);
    resolved(sent, OPTIONS);
    expect(JSON.stringify(sent)).toBe(before);
  });
});
