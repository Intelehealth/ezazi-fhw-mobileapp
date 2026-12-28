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
    // LOCATION is not hideable either (2026-12-21): the device's setup and every sync hang on it.
    expect(issues).toEqual([
      { kind: 'invariant', rule: 'mandatoryMustBeEnabled', path: 'setup.location' },
      { kind: 'invariant', rule: 'notHideable', path: 'setup.location' },
    ]);
  });

  it('lets an admin hide only the form-screen fields in HIDEABLE_FIELDS', () => {
    const personal = (doc: PublishedConfig, key: string) =>
      doc.screens.registration.sections.find((section) => section.key === 'personal')!.fields.find((field) => field.key === key)!;
    expect(broken((doc) => (personal(doc, 'middleName').isEnabled = false))).toEqual([]);
    expect(broken((doc) => (doc.screens.visitDetails.sections.flatMap((section) => section.fields).find((field) => field.key === 'bedNumber')!.isEnabled = false))).toEqual([]);
    expect(
      broken((doc) => {
        const firstName = personal(doc, 'firstName');
        firstName.isEnabled = false;
      }),
    ).toEqual([
      { kind: 'invariant', rule: 'mandatoryMustBeEnabled', path: 'registration.personal.firstName' },
      { kind: 'invariant', rule: 'notHideable', path: 'registration.personal.firstName' },
    ]);
    expect(broken((doc) => (doc.screens.registration.sections[1].isEnabled = false))).toEqual([
      { kind: 'invariant', rule: 'notHideable', path: 'registration.address' },
    ]);
  });

  it('keeps the Phase 1 "locked mandatory" fields mandatory', () => {
    const visit = (doc: PublishedConfig, key: string) => doc.screens.visitDetails.sections.flatMap((section) => section.fields).find((field) => field.key === key)!;
    expect(broken((doc) => (visit(doc, 'lmp').isMandatory = false))).toEqual([
      { kind: 'invariant', rule: 'lockedMandatory', path: 'visitDetails.obstetricHistory.lmp' },
    ]);
    expect(broken((doc) => (visit(doc, 'hospitalId').isMandatory = false))).toEqual([]);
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

describe('date and time limits, care team and parity rule (Phase 1 shape)', () => {
  const field = (doc: PublishedConfig, key: string) =>
    listFields(doc).find((entry) => entry.path.startsWith('visitDetails.') && entry.path.endsWith(`.${key}`))!.field;
  // Parses the example, applies the change to the parsed copy, then parses it again.
  const rejected = (change: (doc: PublishedConfig) => void) => {
    const doc = parseExample();
    change(doc);
    return !publishedConfigSchema.safeParse(doc).success;
  };

  it('reads a relative limit, a field limit and an interval from the example', () => {
    const doc = parseExample();
    expect(field(doc, 'admissionDate').validation).toMatchObject({ minDate: { value: -10, unit: 'days' }, maxDate: { value: 0, unit: 'days' } });
    const placentaTime = listFields(doc).find((entry) => entry.path === 'stage3.placentaAndMembranes.placentaDeliveryTime')!.field;
    expect(placentaTime.validation?.minTime).toEqual({ field: 'stage3.deliveryDetails.deliveryTime' });
    const placenta = doc.screens.stage3.sections.flatMap((section) => section.fields).find((entry) => entry.key === 'placentaDeliveryTime')!;
    expect(placenta.validation?.interval).toEqual({ from: 'stage3.deliveryDetails.deliveryTime', maxMinutes: 60, warnAfterMinutes: 30 });
  });

  it('refuses a limit without a field or a value, or a value without its unit', () => {
    expect(rejected((doc) => { field(doc, 'admissionDate').validation = { minDate: {} }; })).toBe(true);
    expect(rejected((doc) => { field(doc, 'admissionDate').validation = { minDate: { value: -10 } }; })).toBe(true);
    expect(rejected((doc) => { field(doc, 'admissionDate').validation = { minDate: { value: -10, unit: 'fortnights' as 'days' } }; })).toBe(true);
  });

  it('rejects a limit that points at a field the app does not have', () => {
    const doc = parseExample();
    field(doc, 'rupturedMembranesDate').validation = { minDate: { field: 'visitDetails.nope' } };
    expect(checkDocumentRules(doc)).toContainEqual({ kind: 'invariant', rule: 'unknownDateField', path: 'visitDetails.labourDetails.rupturedMembranesDate' });
  });

  it('only accepts the input types Text, Number and Alphanumeric', () => {
    expect(rejected((doc) => { field(doc, 'hospitalId').validation = { inputType: 'digits' as 'Number' }; })).toBe(true);
  });

  it('keeps care-team slots within maxSlots and with unique keys', () => {
    const tooMany = parseExample();
    tooMany.screens.visitDetails.careTeam.maxSlots = 1;
    expect(checkDocumentRules(tooMany)).toContainEqual({ kind: 'invariant', rule: 'careTeamSlots', path: 'screens.visitDetails.careTeam' });
    const twice = parseExample();
    twice.screens.visitDetails.careTeam.slots = twice.screens.visitDetails.careTeam.slots.map((slot) => ({ ...slot, key: 'doctor' }));
    expect(checkDocumentRules(twice)).toContainEqual({ kind: 'invariant', rule: 'careTeamSlots', path: 'screens.visitDetails.careTeam.slots' });
  });

  it('allows zero care-team slots (a midwife-led unit): a normal state', () => {
    const doc = parseExample();
    doc.screens.visitDetails.careTeam.slots = [];
    expect(checkDocumentRules(doc)).toEqual([]);
  });

  it('reads parityVsAge on the Visit Details screen, and crossFieldRules is optional', () => {
    const doc = parseExample();
    expect(doc.screens.visitDetails.parityVsAge).toEqual({ isEnabled: true, minAgeOfFirstPregnancyYears: 12, minIntervalBetweenPregnanciesMonths: 12 });
    const without: Partial<PublishedConfig> = parseExample();
    delete without.crossFieldRules;
    expect(publishedConfigSchema.safeParse(without).success).toBe(true);
  });

  it('names the profile with clientName and updatedAt', () => {
    expect(Object.keys(parseExample().profile).sort()).toEqual(['clientName', 'countryCode', 'id', 'updatedAt']);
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
