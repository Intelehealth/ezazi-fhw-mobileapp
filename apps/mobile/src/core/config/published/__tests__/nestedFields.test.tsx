import { renderHook } from '@testing-library/react-native';
import { z } from 'zod';
import { DELIVERY_FIELDS, isDeliveryFieldVisible, type DeliveryFieldId, type DeliveryInput } from '@ezazi/clinical-rules';
import { DELIVERY_FIELD_PATH, isFieldShown, type ShownAnswers } from '@ezazi/services';
import phase1Response from './fixtures/phase1Response.json';
import { resolveFallback, resolveWithFallback } from '../runtime/fallback';
import { useScreenConfig } from '../useScreenConfig';
import { setConfigForTests } from '../testing';

const resolved = resolveWithFallback(phase1Response, 'default');
if (resolved.kind !== 'resolved') throw new Error('rejected');
const { config } = resolved;

/** Every nesting the response sends: [parent path, option, child path]. */
const sentLinks: [string, string, string][] = [];
type Sent = { key: string; options?: { value: string; children?: Sent[] }[] };
const walk = (place: string, field: Sent): void =>
  field.options?.forEach((option) =>
    option.children?.forEach((child) => {
      sentLinks.push([`${place}.${field.key}`, option.value, `${place}.${child.key}`]);
      walk(place, child);
    }),
  );
for (const [screen, { sections }] of Object.entries(phase1Response.screens)) {
  for (const section of sections) for (const field of section.fields) walk(`${screen}.${section.key}`, field as Sent);
}

describe('fields the response nests under an option', () => {
  it('are the 14 of Phase 1, and the bundled defaults nest the same ones', () => {
    expect(sentLinks).toHaveLength(14);
    const links = (fields: typeof config.fields) => Object.entries(fields).flatMap(([path, field]) => (field.shownWhen ? [[path, field.shownWhen]] : []));
    expect(links(resolveFallback('default').fields)).toEqual(links(config.fields));
  });

  it.each(sentLinks)('%s = %s shows %s', (parent, option, child) => {
    const link = config.fields[child as keyof typeof config.fields].shownWhen;
    expect(link).toEqual([{ field: parent.slice(parent.lastIndexOf('.') + 1), option }]);
  });

  it('a stale answer under a hidden parent shows nothing', () => {
    const at = 'stage4.womanMonitoring';
    const answers = (signs: string) => ({ [`${at}.complicationSigns`]: signs, [`${at}.complicationSignsType`]: ['Other'] }) as ShownAnswers;
    expect(isFieldShown(config.fields, `${at}.complicationSignsOther`, answers('Y'))).toBe(true);
    expect(isFieldShown(config.fields, `${at}.complicationSignsOther`, answers('N'))).toBe(false);
  });

  it('agrees with the Stage 3 rule of clinical-rules for every answer of every parent', () => {
    let compared = 0;
    for (const field of DELIVERY_FIELDS) {
      const rule = field.visibleWhen;
      if (!rule || 'notEquals' in rule) continue; // live-birth inputs are not nested: `appliesTo`
      const parent = DELIVERY_FIELDS.find((entry) => entry.id === rule.field)!;
      if (!('options' in parent.input)) throw new Error('parent has no options');
      for (const { value } of parent.input.options) {
        const input: Partial<Record<DeliveryFieldId, string | string[]>> = {};
        input[parent.id] = parent.input.kind === 'multiSelect' ? [value] : value;
        if (parent.visibleWhen && 'equals' in parent.visibleWhen) input[parent.visibleWhen.field] = parent.visibleWhen.equals;
        const answers = Object.fromEntries(Object.entries(input).map(([id, answer]) => [DELIVERY_FIELD_PATH[id as DeliveryFieldId], answer]));
        expect(isFieldShown(config.fields, DELIVERY_FIELD_PATH[field.id], answers)).toBe(isDeliveryFieldVisible(field.id, input as DeliveryInput));
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(20);
  });
});

describe('useScreenConfig with a nested field', () => {
  beforeEach(() => setConfigForTests({}));
  const base = z.object({ ruptureMembraneStatus: z.string(), rupturedMembranesDate: z.string() });
  const cfg = () => renderHook(() => useScreenConfig('visitDetails')).result.current;

  it('draws and requires the child only while its option is picked', () => {
    const screen = cfg();
    const known = { ruptureMembraneStatus: 'Known', rupturedMembranesDate: '' };
    const other = { ruptureMembraneStatus: 'Unknown', rupturedMembranesDate: '' };
    expect(screen.show('labourDetails.rupturedMembranesDate', known)).toBe(true);
    expect(screen.show('labourDetails.rupturedMembranesDate', other)).toBe(false);
    const schema = screen.schema(base);
    expect(schema.safeParse(known).error?.issues.map((issue) => issue.path)).toEqual([['rupturedMembranesDate']]);
    expect(schema.safeParse(other).success).toBe(true);
  });

  it('still checks a child whose parent is not in the form', () => {
    expect(cfg().schema(base.pick({ rupturedMembranesDate: true })).safeParse({ rupturedMembranesDate: '' }).success).toBe(false);
  });
});
