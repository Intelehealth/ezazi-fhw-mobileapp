import { describe, it, expect } from 'vitest';
import example from '../../../examples/publishedConfig.example.json';
import committedJsonSchema from '../../../examples/publishedConfig.schema.json';
import { publishedConfigJsonSchema } from '../jsonSchema';
import { FIELD_PATHS, listFields } from '../paths';
import { checkDocumentRules } from '../rules';
import { MAX_MEDICINES, MAX_OPTIONS, publishedConfigResponseSchema, publishedConfigSchema, type PublishedConfig } from '../schema';

const parseExample = (): PublishedConfig => publishedConfigSchema.parse(structuredClone(example));

describe('examples/publishedConfig.example.json', () => {
  it('is a valid document that keeps every structural rule', () => {
    expect(checkDocumentRules(parseExample())).toEqual([]);
  });

  it('lists exactly the typed field paths', () => {
    expect(listFields(parseExample()).map((entry) => entry.path)).toEqual([...FIELD_PATHS]);
  });
});

describe('checkDocumentRules', () => {
  const broken = (change: (doc: PublishedConfig) => void) => {
    const doc = parseExample();
    change(doc);
    return checkDocumentRules(doc);
  };

  it('lets Stage 4 be switched off on its own (Stage 3 has no switch: it is always on)', () => {
    expect(broken((doc) => (doc.features.stage4.isEnabled = false))).toEqual([]);
    expect(Object.keys(parseExample().features)).not.toContain('stage3');
  });

  it('rejects a mandatory field that is hidden', () => {
    const issues = broken((doc) => (doc.screens.setup.fields[0].isEnabled = false));
    expect(issues).toEqual([{ kind: 'invariant', rule: 'mandatoryMustBeEnabled', path: 'setup.location' }]);
  });

  it('lets an admin hide only the form-screen fields in HIDEABLE_FIELDS', () => {
    const personal = (doc: PublishedConfig, key: string) =>
      doc.screens.registration.sections.find((section) => section.key === 'personal')!.fields.find((field) => field.key === key)!;
    expect(broken((doc) => (personal(doc, 'middleName').isEnabled = false))).toEqual([]);
    expect(broken((doc) => (doc.screens.visitDetails.fields.find((field) => field.key === 'bedNumber')!.isEnabled = false))).toEqual([]);
    expect(
      broken((doc) => {
        const firstName = personal(doc, 'firstName');
        firstName.isEnabled = false;
        firstName.isMandatory = false;
      }),
    ).toEqual([{ kind: 'invariant', rule: 'notHideable', path: 'registration.personal.firstName' }]);
    expect(broken((doc) => (doc.screens.registration.sections[1].isEnabled = false))).toEqual([
      { kind: 'invariant', rule: 'notHideable', path: 'registration.address' },
    ]);
  });

  it('knows nothing about clinical locks: hiding a Stage 1 field is a structural non-issue', () => {
    const issues = broken((doc) => {
      const posture = doc.screens.stage1.fields.find((field) => field.key === 'posture')!;
      posture.isEnabled = false;
      posture.isMandatory = false;
    });
    expect(issues).toEqual([]);
  });
});

describe('publishedConfigResponseSchema (what the server must send)', () => {
  const withVersions = (schemaVersion: unknown, configVersion: unknown) => ({ ...structuredClone(example), schemaVersion, configVersion });

  it('accepts the example', () => {
    expect(publishedConfigResponseSchema.safeParse(example).success).toBe(true);
  });

  it('refuses a configVersion below 1 or not whole, and a schemaVersion this package cannot read', () => {
    for (const configVersion of [0, -1, 1.5]) {
      expect(publishedConfigResponseSchema.safeParse(withVersions(1, configVersion)).success).toBe(false);
    }
    expect(publishedConfigResponseSchema.safeParse(withVersions(2, 1)).success).toBe(false);
  });

  it('the JSON Schema says the same: configVersion minimum 1, schemaVersion 1 only', () => {
    const properties = (publishedConfigJsonSchema() as { properties: Record<string, Record<string, unknown>> }).properties;
    expect(properties.configVersion).toMatchObject({ type: 'integer', minimum: 1 });
    expect(properties.schemaVersion).toMatchObject({ const: 1 });
  });

  it('the app fallback shape (configVersion 0) is still read by publishedConfigSchema', () => {
    expect(publishedConfigSchema.safeParse(withVersions(1, 0)).success).toBe(true);
  });
});

describe('examples/publishedConfig.schema.json', () => {
  it('matches the zod schema (run `npm run export:json-schema` after a schema change)', () => {
    expect(committedJsonSchema).toEqual(publishedConfigJsonSchema());
  });
});

describe('list caps', () => {
  it('refuses a field with more than MAX_OPTIONS options, or more than MAX_MEDICINES medicines', () => {
    const tooManyOptions = structuredClone(example) as unknown as PublishedConfig;
    tooManyOptions.screens.stage1.fields[0].options = Array.from({ length: MAX_OPTIONS + 1 }, (_, i) => ({ value: `o${i}`, isEnabled: true }));
    expect(publishedConfigSchema.safeParse(tooManyOptions).success).toBe(false);

    const tooManyMedicines = structuredClone(example) as unknown as PublishedConfig;
    tooManyMedicines.masterData.medicines = Array.from({ length: MAX_MEDICINES + 1 }, (_, i) => ({ ...example.masterData.medicines[0], name: `m${i}` }));
    expect(publishedConfigSchema.safeParse(tooManyMedicines).success).toBe(false);
  });
});
