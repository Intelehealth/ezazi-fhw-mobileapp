import { listFields, type FieldPath, type PublishedConfig } from '@ezazi/schemas';
import phase1Response from './fixtures/phase1Response.json';
import { resolveWithFallback } from '../runtime/fallback';
import { toFieldView } from '../fieldView';

type Json = Record<string, unknown>;

/** Nested fields are lifted beside their parent, so an option is compared without its `children`. */
const withoutChildren = (field: Json): Json =>
  Array.isArray(field.options)
    ? { ...field, options: (field.options as Json[]).map(({ children: _children, ...option }) => option) }
    : field;

describe('the Phase 1 response, exactly as the server sends it', () => {
  const result = resolveWithFallback(phase1Response, 'default');
  if (result.kind !== 'resolved') throw new Error(JSON.stringify(result.issues));
  const { config, issues } = result;
  const sent = phase1Response as unknown as PublishedConfig;

  it('reads the version from `version`', () => {
    expect(config.configVersion).toBe(phase1Response.version);
  });

  it('knows every field, option and address level in it', () => {
    expect(issues.filter((issue) => issue.kind === 'unknownEntry')).toEqual([]);
  });

  it.each(listFields(sent).map(({ path, field }) => [path, field] as const))('keeps every property of %s', (path, field) => {
    expect(config.fields[path as keyof typeof config.fields]).toMatchObject(withoutChildren(field as unknown as Json));
  });

  it('keeps the sections, address levels, parity rule and theme values', () => {
    const { registration, visitDetails } = config.document.screens;
    expect(visitDetails.sections.map((section) => section.key)).toEqual(['admission', 'obstetricHistory', 'labourDetails']);
    expect(registration.sections[1].addressHierarchy).toEqual(sent.screens.registration.sections[1].addressHierarchy);
    expect(visitDetails.parityVsAge).toEqual(sent.screens.visitDetails.parityVsAge);
    expect(config.document.themeConfig).toEqual(sent.themeConfig);
  });
});

describe('character rules from what a field holds', () => {
  const result = resolveWithFallback(phase1Response, 'default');
  if (result.kind !== 'resolved') throw new Error('rejected');
  const rule = (path: FieldPath) => toFieldView(result.config, path, 'en').validation?.inputType;

  it('digits for a phone number, letters and digits for a bed number, none for a measured number', () => {
    expect(rule('registration.personal.mobileNumber')).toBe('Number');
    expect(rule('visitDetails.admission.bedNumber')).toBe('Alphanumeric');
    expect(rule('stage3.newbornDetails.birthWeight')).toBeUndefined();
    expect(rule('stage4.womanMonitoring.temperature')).toBeUndefined();
  });
});
