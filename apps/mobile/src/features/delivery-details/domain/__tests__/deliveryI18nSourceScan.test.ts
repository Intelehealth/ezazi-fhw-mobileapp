import { DELIVERY_FIELDS, DELIVERY_FIELD_ID as F, DELIVERY_SECTIONS, DELIVERY_VALUE as V, validateDelivery } from '@ezazi/clinical-rules';
import type { DeliveryInput } from '@ezazi/clinical-rules';

import en from '@/core/i18n/locales/en.json';

// The mobile app has no @types/node: the two Node modules this scan needs are typed here, by hand.
interface Dirent {
  name: string;
  isDirectory(): boolean;
}
declare const __dirname: string;
declare const require: (id: string) => unknown;
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs') as {
  readdirSync(dir: string, options: { withFileTypes: true }): Dirent[];
  readFileSync(file: string, encoding: 'utf8'): string;
};
const path = require('path') as { resolve(...parts: string[]): string; join(...parts: string[]): string };
/* eslint-enable @typescript-eslint/no-require-imports */

// QA stress round 2: the key list is DERIVED from the feature's source files and from the rules' real output, not
// hand-typed, so a key added to a component without its en.json text is caught.

const FEATURE = path.resolve(__dirname, '../..');
const lookup = (tree: unknown, key: string): unknown => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tree);

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

describe('every translation key the delivery-details feature uses exists in en.json', () => {
  const files = sources(FEATURE);
  const literal: { key: string; file: string }[] = [];
  const dynamic: { prefix: string; file: string }[] = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\bt\(\s*(['"`])([^'"`]+)\1/g)) {
      const key = m[2];
      if (m[1] === '`' && key.includes('${')) dynamic.push({ prefix: key.slice(0, key.indexOf('${')), file });
      else if (/^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9_]+)+$/.test(key)) literal.push({ key, file });
    }
    // keys written as plain string constants ('delivery.x.y') anywhere in the feature
    for (const m of text.matchAll(/['"`](delivery\.[A-Za-z0-9_.]+)['"`]/g)) literal.push({ key: m[1], file });
  }

  it('finds the feature sources and a plausible number of keys (guards against a broken scan)', () => {
    expect(files.length).toBeGreaterThan(15);
    expect(literal.length).toBeGreaterThan(20);
  });

  it('every literal key resolves to a non-empty string in en.json', () => {
    const missing = [...new Set(literal.map((l) => l.key))].filter((k) => typeof lookup(en, k) !== 'string' || lookup(en, k) === '');
    expect(missing).toEqual([]);
  });

  it('every dynamic prefix has at least one string child, and the known dynamic families are complete', () => {
    for (const { prefix } of dynamic) {
      const node = lookup(en, prefix.replace(/\.$/, ''));
      expect([prefix, typeof node === 'object' && node !== null]).toEqual([prefix, true]);
    }
    // delivery.warning.<kind>: the only kind is prolongedThirdStage
    expect(typeof lookup(en, 'delivery.warning.prolongedThirdStage')).toBe('string');
    expect(Object.keys(lookup(en, 'delivery.warning') as object).sort()).toEqual(['prolongedThirdStage']);
  });

  it('every validation key the rules can really emit (harvested by fuzzing validateDelivery) has an English text', () => {
    const NOW = Date.UTC(2026, 11, 9, 10, 30, 15);
    const WEIRD = [null, undefined, '', ' ', 'junk', '99', '-1', 'Other', 'Yes', 'No', V.STILLBIRTH, V.LIVE_BIRTH, V.NONE, [], ['None', 'Other'], ['Other'], ['x']];
    const keys = new Set<string>();
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const dates = ['09/12/2026', '10/12/2026', '08/12/2026', '31/02/2026', ''];
    const times = ['15:00', '15:50', '17:00', '00:00', '25:00', ''];
    for (let i = 0; i < 4000; i += 1) {
      const input: Record<string, unknown> = {};
      for (const f of DELIVERY_FIELDS) {
        input[f.id] = f.input.kind === 'date' ? dates[Math.floor(rnd() * dates.length)] : f.input.kind === 'time' ? times[Math.floor(rnd() * times.length)] : WEIRD[Math.floor(rnd() * WEIRD.length)];
      }
      const bounds = rnd() < 0.5 ? { min: 500, max: 6000 } : undefined;
      for (const e of validateDelivery(input as DeliveryInput, { activeLabourDiagnosed: '09/12/2026 14:00', utcOffsetMinutes: 345, birthWeightBounds: bounds }, NOW).errors) keys.add(e.messageKey);
    }
    expect(keys.size).toBeGreaterThan(20);
    const missing = [...keys].filter((k) => typeof lookup(en, k) !== 'string' || lookup(en, k) === '');
    expect(missing).toEqual([]);
  });

  it('every field, option and section the package declares has an English text', () => {
    const keys = [
      ...DELIVERY_FIELDS.flatMap((f) => [f.labelKey, ...('options' in f.input ? f.input.options.map((o) => o.labelKey) : [])]),
      ...DELIVERY_SECTIONS.map((s) => s.labelKey),
    ];
    expect(keys.filter((k) => typeof lookup(en, k) !== 'string' || lookup(en, k) === '')).toEqual([]);
  });

  it('en.json has no delivery.* text that no code can reach (orphan keys), apart from the declared families', () => {
    const used = new Set(literal.map((l) => l.key));
    const known = (key: string) =>
      used.has(key) ||
      /^delivery\.(field|option|section|validation|placeholder)\./.test(key) ||
      /^delivery\.warning\./.test(key);
    const all: string[] = [];
    const walk = (node: unknown, prefix: string) => {
      if (typeof node === 'string') all.push(prefix);
      else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, `${prefix}.${k}`);
    };
    walk((en as Record<string, unknown>).delivery, 'delivery');
    expect(all.filter((k) => !known(k))).toEqual([]);
  });

  it('interpolation variables each message uses are ones the code passes ({{minutes}}, {{range}}, {{min}}, {{max}}, header values)', () => {
    const allowed = new Set(['minutes', 'range', 'min', 'max', 'ezId', 'name', 'age', 'gravida', 'parity', 'mrn', 'count', 'value']);
    const bad: string[] = [];
    const walk = (node: unknown, prefix: string) => {
      if (typeof node === 'string') {
        for (const m of node.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) if (!allowed.has(m[1])) bad.push(`${prefix}:${m[1]}`);
      } else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, `${prefix}.${k}`);
    };
    walk((en as Record<string, unknown>).delivery, 'delivery');
    expect(bad).toEqual([]);
  });

  it('the field id constants used in placeholders exist', () => {
    const ids = new Set(Object.values(F));
    for (const key of Object.keys((en as { delivery: { placeholder: object } }).delivery.placeholder)) expect([key, ids.has(key as never)]).toEqual([key, true]);
  });
});
