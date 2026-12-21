import '@/core/i18n';
import { renderHook } from '@testing-library/react-native';
import { z } from 'zod';
import { isFormScreen, listFields, type FieldPath } from '@ezazi/schemas';
import { resolveFallback, resolveWithFallback } from '../runtime/fallback';
import { resetConfigForTests, setConfigForTests } from '../testing';
import { useScreenConfig } from '..';

jest.mock('@/core/api/config.api', () => ({ fetchPublishedConfig: jest.fn() }));

const TEXT_RULE_KEYS = ['inputType', 'allowedSymbols', 'minLength', 'maxLength', 'pattern'];
const textRules = (validation: object | undefined) =>
  Object.fromEntries(Object.entries(validation ?? {}).filter(([key]) => TEXT_RULE_KEYS.includes(key)));

/** A partial server document that sends `validation` for one form-screen field. */
function sendValidation(path: string, validation: object) {
  const [screen, ...rest] = path.split('.');
  const field = { key: rest[rest.length - 1], validation };
  const screenDoc = rest.length === 2 ? { sections: [{ key: rest[0], fields: [field] }] } : { fields: [field] };
  return { schemaVersion: 1, configVersion: 2, screens: { [screen]: screenDoc } };
}

/** Every form-screen field the safety file gives text rules. */
const fieldsWithLocalRules = listFields(resolveFallback('default').document)
  .filter((entry) => isFormScreen(entry.path.split('.')[0]) && Object.keys(textRules(entry.field.validation)).length > 0)
  .map((entry) => entry.path as FieldPath);

beforeEach(() => resetConfigForTests());

describe('server first: a rule the server sends always wins over the local safety file', () => {
  it('covers the fields that have local rules', () => {
    expect(fieldsWithLocalRules.length).toBeGreaterThan(0);
  });

  it.each(fieldsWithLocalRules)('%s: each rule the server sends wins, looser or stricter; the rest stay local', (path) => {
    const local = textRules(resolveFallback('default').fields[path].validation);
    const cases: Record<string, unknown>[] = [{ maxLength: 500 }, { inputType: 'Text' }, { minLength: 2, maxLength: 3 }, { maxLength: 1 }];
    for (const sent of cases) {
      const result = resolveWithFallback(sendValidation(path, sent), 'default');
      if (result.kind !== 'resolved') throw new Error(JSON.stringify(result.issues));
      const rules = textRules(result.config.fields[path].validation);
      expect(rules).toMatchObject(sent);
      for (const [key, value] of Object.entries(local)) {
        // A local bound that contradicts the server's is dropped; every other local rule stays.
        const contradicted =
          key === 'minLength' && typeof sent.maxLength === 'number' && !('minLength' in sent) && (value as number) > sent.maxLength;
        if (!(key in sent)) expect(rules[key]).toEqual(contradicted ? undefined : value);
      }
    }
  });

  it('lets a value through that only the looser server rule allows (Bangladesh: 4-digit postal, 11-digit mobile)', () => {
    setConfigForTests({
      screens: {
        registration: {
          sections: [
            { key: 'personal', fields: [{ key: 'mobileNumber', validation: { inputType: 'Number', minLength: 11, maxLength: 11 } }] },
            { key: 'address', fields: [{ key: 'postalCode', validation: { inputType: 'Number', minLength: 4, maxLength: 4 } }] },
          ],
        },
      },
    });
    const { result } = renderHook(() => useScreenConfig('registration'));
    const schema = result.current.schema(z.object({ mobileNumber: z.string(), postalCode: z.string() }));
    expect(schema.safeParse({ mobileNumber: '01712345678', postalCode: '1207' }).success).toBe(true);
    expect(schema.safeParse({ mobileNumber: '9999999999', postalCode: '1207' }).success).toBe(false);
    expect(schema.safeParse({ mobileNumber: '01712345678', postalCode: '400703' }).success).toBe(false);
  });

  it('uses the local rules only for a field the server sent none for', () => {
    const { result } = renderHook(() => useScreenConfig('registration'));
    const schema = result.current.schema(z.object({ postalCode: z.string() }));
    expect(schema.safeParse({ postalCode: '400703' }).success).toBe(true); // India build: 6 digits
    expect(schema.safeParse({ postalCode: '1207' }).success).toBe(false);
  });
});
