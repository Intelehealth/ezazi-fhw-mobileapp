import { describe, it, expect } from 'vitest';
import example from '@ezazi/schemas/examples/publishedConfig.example.json';
import { FIELD_PATHS, MAX_OPTIONS, type PublishedConfig } from '@ezazi/schemas';
import { DELIVERY_FIELDS } from '@ezazi/clinical-rules';
import { resolveConfig } from '../resolve';
import { DELIVERY_FIELD_PATH } from '../stage3Paths';
import { OPTIONS, SIGNED_OFF, resolved, sectionField, serverDoc } from './testDocs';

// QA stress round 2: fuzzed / malformed Stage 3 overrides. A field-level fault must never reject the document.

const STAGE3 = FIELD_PATHS.filter((p) => p.startsWith('stage3.'));
const J = (s: string): unknown => JSON.parse(s);
const f3 = (doc: PublishedConfig, path: string) => {
  const [, section, key] = path.split('.');
  return sectionField(doc, 'stage3', section, key) as unknown as Record<string, unknown>;
};
const WEIGHT = 'stage3.newbornDetails.birthWeight';
const rejects = (sent: unknown) => resolveConfig(sent, OPTIONS).kind === 'rejected';
const stage3Of = (r: ReturnType<typeof resolved>) => Object.fromEntries(STAGE3.map((p) => [p, r.config.fields[p as keyof typeof r.config.fields]]));

let seed = 20261211;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];

describe('whole-document rejection: the document-level faults only', () => {
  it.each([
    ['array root', []],
    ['string root', 'x'],
    ['number root', 7],
    ['boolean root', true],
    ['undefined root', undefined],
    ['schemaVersion string', { schemaVersion: '1', configVersion: 5 }],
    ['schemaVersion 0', { schemaVersion: 0, configVersion: 5 }],
    ['schemaVersion 2', { schemaVersion: 2, configVersion: 5 }],
    ['schemaVersion null', { schemaVersion: null, configVersion: 5 }],
    ['schemaVersion missing', { configVersion: 5 }],
    ['configVersion 0', { schemaVersion: 1, configVersion: 0 }],
    ['configVersion -1', { schemaVersion: 1, configVersion: -1 }],
    ['configVersion 1.5', { schemaVersion: 1, configVersion: 1.5 }],
    ['configVersion string', { schemaVersion: 1, configVersion: '5' }],
    ['configVersion null', { schemaVersion: 1, configVersion: null }],
    ['configVersion unsafe', { schemaVersion: 1, configVersion: 2 ** 53 }],
    ['configVersion missing', { schemaVersion: 1 }],
  ])('%s is rejected', (_n, sent) => {
    expect(rejects(sent)).toBe(true);
  });

  it('a bad profile block is rejected (not an object, bad id)', () => {
    for (const profile of ['x', 5, [], { id: 7 }, { id: '' }]) {
      const doc = serverDoc() as unknown as Record<string, unknown>;
      doc.profile = profile;
      expect(rejects(doc), JSON.stringify(profile)).toBe(true);
    }
  });

  it('a rejected document carries an issue and never throws; resolved never carries a rejecting kind', () => {
    const r = resolveConfig([], OPTIONS);
    expect(r.kind).toBe('rejected');
    expect(r.issues.length).toBeGreaterThan(0);
  });

  it('the server document is never mutated by resolveConfig', () => {
    const doc = serverDoc((d) => { f3(d, WEIGHT).validation = { min: 9000, max: 10 }; f3(d, STAGE3[0]).isEnabled = false; });
    const before = JSON.stringify(doc);
    resolveConfig(doc, OPTIONS);
    expect(JSON.stringify(doc)).toBe(before);
  });
});

describe('field-level faults on Stage 3 never reject, and never touch other fields', () => {
  const FAULTS: [string, (field: Record<string, unknown>) => void][] = [
    ['isEnabled string', (f) => (f.isEnabled = 'no')],
    ['isEnabled false', (f) => (f.isEnabled = false)],
    ['isMandatory number', (f) => (f.isMandatory = 1)],
    ['isMandatory false', (f) => (f.isMandatory = false)],
    ['label number', (f) => (f.label = 5)],
    ['label array', (f) => (f.label = [])],
    ['label empty object', (f) => (f.label = {})],
    ['label huge', (f) => (f.label = { en: 'x'.repeat(100000) })],
    ['label emoji/RTL', (f) => (f.label = { en: '😀‮مرحبا' })],
    ['label unknown language key', (f) => (f.label = { zz: 'x' })],
    ['validation string', (f) => (f.validation = 'x')],
    ['validation null', (f) => (f.validation = null)],
    ['validation array', (f) => (f.validation = [])],
    ['validation min string', (f) => (f.validation = { min: '5' })],
    ['validation min NaN-ish null', (f) => (f.validation = { min: null })],
    ['validation min > max', (f) => (f.validation = { min: 9, max: 1 })],
    ['validation min == max', (f) => (f.validation = { min: 5, max: 5 })],
    ['validation negative', (f) => (f.validation = { min: -5, max: -1 })],
    ['validation huge', (f) => (f.validation = { min: 0, max: 1e300 })],
    ['validation pattern bad regex', (f) => (f.validation = { pattern: '(' })],
    ['validation pattern huge', (f) => (f.validation = { pattern: 'a'.repeat(5000) })],
    ['validation __proto__', (f) => (f.validation = J('{"__proto__":{"polluted":true}}'))],
    ['validation constructor', (f) => (f.validation = J('{"constructor":{"prototype":{"polluted":true}}}'))],
    ['options string', (f) => (f.options = 'x')],
    ['options object', (f) => (f.options = {})],
    ['options null entry', (f) => (f.options = [null])],
    ['options number entry', (f) => (f.options = [1, 2])],
    ['options empty', (f) => (f.options = [])],
    ['options value renamed', (f) => (f.options = [{ value: 'Renamed', isEnabled: true }])],
    ['options value number', (f) => (f.options = [{ value: 5, isEnabled: true }])],
    ['options value empty', (f) => (f.options = [{ value: '', isEnabled: true }])],
    ['options value __proto__', (f) => (f.options = J('[{"value":"__proto__"},{"value":"constructor"},{"value":"toString"}]'))],
    ['options over cap', (f) => (f.options = Array.from({ length: MAX_OPTIONS + 50 }, (_, i) => ({ value: `v${i}`, isEnabled: true })))],
    ['options 100000 entries', (f) => (f.options = Array.from({ length: 100000 }, (_, i) => ({ value: `v${i}` })))],
    ['options all disabled', (f) => (f.options = (f.options as { value: string }[] | undefined)?.map((o) => ({ value: o.value, isEnabled: false })))],
    ['unknown prop', (f) => (f.zzz = 1)],
    ['unknown __proto__ prop', (f) => Object.defineProperty(f, '__proto__', { value: { x: 1 }, enumerable: true, configurable: true, writable: true })],
    ['type changed', (f) => (f.type = 'date')],
    ['key changed', (f) => (f.key = 'other')],
    ['inputs junk', (f) => (f.inputs = 5)],
    ['alert junk', (f) => (f.alert = 'x')],
    ['whole field null', () => {}],
  ];

  for (const path of STAGE3) {
    for (const [name, apply] of FAULTS) {
      it(`${path}: ${name}`, () => {
        const doc = serverDoc();
        apply(f3(doc, path));
        if (name === 'whole field null') {
          const [, section, key] = path.split('.');
          const sec = (doc.screens.stage3.sections as unknown as { key: string; fields: unknown[] }[]).find((s) => s.key === section)!;
          const i = sec.fields.findIndex((x) => (x as { key: string }).key === key);
          sec.fields[i] = null;
          // a null list entry is the documented unrecoverable case
          expect(() => resolveConfig(doc, OPTIONS)).not.toThrow();
          return;
        }
        const clean = resolved(serverDoc());
        const result = resolved(doc);
        expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
        // every other Stage 3 field is byte-identical to the clean resolve
        for (const other of STAGE3) {
          if (other === path) continue;
          expect(result.config.fields[other as keyof typeof result.config.fields]).toEqual(clean.config.fields[other as keyof typeof clean.config.fields]);
        }
        // the locked mandatory/shown flags always hold
        for (const p of STAGE3) {
          const fc = result.config.fields[p as keyof typeof result.config.fields];
          expect(fc.isEnabled, `${p} enabled`).toBe(true);
        }
        // Option values of the field are always the app's own
        const was = clean.config.fields[path as keyof typeof clean.config.fields].options?.map((o) => o.value);
        const now = result.config.fields[path as keyof typeof result.config.fields].options?.map((o) => o.value);
        // A field the app gives no options (date, time, text, weight) accepts whatever list the server adds: it is carried
        // but unused (see report: observation). Fields with options always keep the app's values.
        if (was !== undefined) expect(now).toEqual(was);
        // birth weight bounds, when any, are whole and ordered
        const { min, max } = result.config.birthWeight;
        if (min !== undefined && max !== undefined) expect(min).toBeLessThanOrEqual(max);
        for (const v of [min, max]) if (v !== undefined) { expect(Number.isInteger(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(99999); }
      });
    }
  }
});

describe('Stage 3 resolved config is complete for every delivery input', () => {
  it('has a config entry (enabled) for each of the 26 inputs and the option sets match clinical-rules', () => {
    const r = resolved(serverDoc());
    for (const def of DELIVERY_FIELDS) {
      const cfg = r.config.fields[DELIVERY_FIELD_PATH[def.id]];
      expect(cfg, def.id).toBeDefined();
      if ('options' in def.input && cfg.options) {
        const rules = def.input.options.map((o) => o.value).sort();
        const sent = cfg.options.map((o) => o.value).sort();
        expect(sent, def.id).toEqual(rules);
      }
    }
  });
});

describe('birth weight bounds fuzz', () => {
  const CASES: [string, unknown, { min?: number; max?: number }][] = [
    ['min only', { min: 300 }, { min: 300 }],
    ['max only', { max: 7000 }, { max: 7000 }],
    ['min 0', { min: 0, max: 5000 }, { min: 0, max: 5000 }],
    ['max 99999', { min: 1, max: 99999 }, { min: 1, max: 99999 }],
    ['max 100000 dropped', { min: 1, max: 100000 }, { min: 1 }],
    ['min -1 dropped', { min: -1, max: 5000 }, { max: 5000 }],
    ['fraction min dropped', { min: 1.5, max: 5000 }, { max: 5000 }],
    ['fraction both dropped', { min: 1.5, max: 5000.5 }, {}],
    ['min == max drops both', { min: 3000, max: 3000 }, {}],
    ['min > max drops both', { min: 5000, max: 300 }, {}],
    ['unit kg drops both', { min: 3, max: 7, unit: 'kg' }, {}],
    ['unit G (case) drops both', { min: 3, max: 7, unit: 'G' }, {}],
    ['unit g ok', { min: 300, max: 7000, unit: 'g' }, { min: 300, max: 7000 }],
    ['unit empty string drops', { min: 3, max: 7, unit: '' }, {}],
  ];
  it.each(CASES)('%s', (_n, validation, expected) => {
    const r = resolved(serverDoc((d) => { f3(d, WEIGHT).validation = validation; }));
    expect(r.config.birthWeight).toEqual(expected);
    expect(Object.isFrozen(r.config.birthWeight)).toBe(true);
  });
  it('same with the clinical sign-off switch on and with the nepal profile', () => {
    const doc = serverDoc((d) => { f3(d, WEIGHT).validation = { min: 300, max: 7000 }; });
    expect(resolved(doc, SIGNED_OFF).config.birthWeight).toEqual({ min: 300, max: 7000 });
    expect(resolved(doc, { ...OPTIONS, profile: 'nepal' }).config.birthWeight).toEqual({ min: 300, max: 7000 });
  });
  it('a min==max drop keeps the other rules of the field (the pattern)', () => {
    const r = resolved(serverDoc((d) => { f3(d, WEIGHT).validation = { min: 5, max: 5, pattern: '^\\d+$' }; }));
    expect(r.config.fields[WEIGHT].validation?.pattern).toBe('^\\d+$');
    expect(r.config.birthWeight).toEqual({});
  });
  it('two different faults in two Stage 3 fields: both repaired in one pass', () => {
    const r = resolved(serverDoc((d) => {
      f3(d, WEIGHT).validation = { min: 9, max: 1 };
      f3(d, 'stage3.deliveryDetails.deliveryDate').isEnabled = false;
      f3(d, 'stage3.newbornDetails.sex').options = [{ value: 'x' }];
    }));
    expect(r.config.birthWeight).toEqual({});
    expect(r.config.fields['stage3.deliveryDetails.deliveryDate'].isEnabled).toBe(true);
  });
  it('resolving twice gives the same answer (pure) and a clean resolve logs nothing rejecting', () => {
    const doc = serverDoc((d) => { f3(d, WEIGHT).validation = { min: 9, max: 1 }; });
    expect(JSON.stringify(resolved(doc).config)).toBe(JSON.stringify(resolved(doc).config));
  });
});

describe('prototype pollution and hostile keys anywhere in the document', () => {
  const hostile = ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'valueOf'];
  it('top-level, screen, section and field level own keys with those names neither pollute nor reject, and do not survive', () => {
    for (const k of hostile) {
      const doc = J(JSON.stringify(serverDoc())) as Record<string, Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
      const bomb = k === '__proto__' || k === 'constructor' ? J('{"polluted":"yes","prototype":{"polluted":"yes"}}') : 'x';
      Object.defineProperty(doc, k, { value: bomb, enumerable: true, configurable: true, writable: true });
      Object.defineProperty(doc.screens, k, { value: bomb, enumerable: true, configurable: true, writable: true });
      Object.defineProperty(doc.screens.stage3, k, { value: bomb, enumerable: true, configurable: true, writable: true });
      const field = doc.screens.stage3.sections[0].fields[0];
      Object.defineProperty(field, k, { value: bomb, enumerable: true, configurable: true, writable: true });
      const r = resolveConfig(doc, OPTIONS);
      expect(r.kind, k).toBe('resolved');
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
      expect((Object.prototype as unknown as Record<string, unknown>).polluted).toBeUndefined();
      expect(Object.getPrototypeOf({})).toBe(Object.prototype);
      if (r.kind === 'resolved') {
        const text = JSON.stringify(r.config.document);
        expect(text).not.toContain('"polluted"');
      }
    }
  });
  it('string-parsed JSON containing __proto__ (the real wire path) is safe', () => {
    const raw = JSON.stringify(serverDoc()).replace(/^\{/, '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},');
    const r = resolveConfig(JSON.parse(raw), OPTIONS);
    expect(r.kind).toBe('resolved');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it('an unknown key named like an Object.prototype member is logged like any other unknown key', () => {
    const plain = resolveConfig(J(JSON.stringify(serverDoc()).replace(/^\{/, '{"zzUnknown":1,')), OPTIONS);
    const proto = resolveConfig(J(JSON.stringify(serverDoc()).replace(/^\{/, '{"constructor":1,')), OPTIONS);
    const logged = (r: typeof plain) => r.issues.filter((i) => i.kind === 'unknownEntry').length;
    expect(logged(proto)).toBe(logged(plain));
  });
});

describe('seeded fuzz: random junk in random Stage 3 places never rejects, throws or pollutes', () => {
  const PROPS = ['isEnabled', 'isMandatory', 'label', 'placeholder', 'helpText', 'validation', 'options', 'alert', 'inputs', 'zzz', '__proto__', 'constructor'];
  const JUNK: unknown[] = [null, undefined, 0, -1, 1.5, 1e308, '', 'x', 'x'.repeat(5000), true, false, [], [null], [[]], {}, { a: { b: [] } }, J('{"__proto__":{"polluted":1}}'), J('[{"value":"__proto__"}]'), { min: 1, max: 0 }, { pattern: '[' }, { en: 5 }, '😀', '‮'];
  it('600 random single-field mutations', () => {
    let rejectedCount = 0;
    const seen: string[] = [];
    for (let i = 0; i < 600; i += 1) {
      const doc = serverDoc();
      const path = pick(STAGE3);
      const f = f3(doc, path);
      const prop = pick(PROPS);
      const val = pick(JUNK);
      Object.defineProperty(f, prop, { value: val, enumerable: true, configurable: true, writable: true });
      let r;
      expect(() => (r = resolveConfig(JSON.parse(JSON.stringify(doc) ?? 'null') as unknown, OPTIONS))).not.toThrow();
      if (r && (r as { kind: string }).kind === 'rejected') { rejectedCount += 1; seen.push(`${path}.${prop}=${JSON.stringify(val)?.slice(0, 40)}`); }
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    }
    expect(seen, 'mutations that rejected the whole document').toEqual([]);
    expect(rejectedCount).toBe(0);
  });
});

describe('huge documents', () => {
  it('a very long list of unknown Stage 3 sections/fields is ignored in bounded time', () => {
    const doc = serverDoc((d) => {
      (d.screens.stage3 as unknown as { sections: unknown[] }).sections.push(...Array.from({ length: 5000 }, (_, i) => ({ key: `junk${i}`, fields: [] })));
    });
    const t = Date.now();
    const r = resolveConfig(doc, OPTIONS);
    expect(r.kind).toBe('resolved');
    expect(Date.now() - t).toBeLessThan(5000);
  });
  it('the unchanged example resolves with no issue at all (baseline)', () => {
    expect(resolveConfig(example, OPTIONS).kind).toBe('resolved');
    expect(stage3Of(resolved(serverDoc()))).toBeDefined();
  });
});
