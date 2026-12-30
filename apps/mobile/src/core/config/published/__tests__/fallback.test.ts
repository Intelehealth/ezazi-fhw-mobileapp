import { ALERT_THRESHOLDS, BASE_RANGES, MEDICINE_CATALOGUE, RISK_SCORE, getStage1And2Fields } from '@ezazi/clinical-rules';
import type { RangeId } from '@ezazi/clinical-rules';
import { FIELD_PATHS, isFormScreen, listFields, publishedConfigSchema } from '@ezazi/schemas';
import { CLIENT_REGISTRY } from '@/core/config/clients/registry';
import example from '@ezazi/schemas/examples/publishedConfig.example.json';
import fallbackDocument from '../runtime/default.json';
import { FALLBACK_DOCUMENT, resolveFallback, resolveWithFallback, withClientValues } from '../runtime/fallback';

/** The app's fallback (`runtime/default.json`) kept honest against clinical-rules: Android parity. */
describe('the fallback document', () => {
  it('resolves on its own with no issues, as version 0', () => {
    const result = resolveWithFallback(null, 'default');
    if (result.kind !== 'resolved') throw new Error(JSON.stringify(result.issues));
    expect(result.issues).toEqual([]);
    expect(result.config.origin).toBe('bundled');
    expect(result.config.configVersion).toBe(0);
  });

  it.each(Object.keys(CLIENT_REGISTRY))('is in validated form for client %s, so the device may skip validating it (fallbackIsParsed)', (id) => {
    const document = withClientValues(fallbackDocument, CLIENT_REGISTRY[id]);
    expect(publishedConfigSchema.parse(structuredClone(document))).toEqual(document);
  });

  it('is built on a copy: the imported default.json is never changed', () => {
    expect(FALLBACK_DOCUMENT).not.toBe(fallbackDocument);
    expect(JSON.stringify(fallbackDocument)).not.toContain('callingCode');
  });

  it('lists exactly the typed field paths', () => {
    expect(listFields(resolveFallback('default').document).map((entry) => entry.path)).toEqual([...FIELD_PATHS]);
  });

  it('carries no labels: the translation files are the default', () => {
    expect(JSON.stringify(fallbackDocument.screens)).not.toContain('"label"');
  });

  it('carries exactly these form-screen rules (the safety net; the server replaces them when it sends any)', () => {
    const rules = (client: string) =>
      Object.fromEntries(
        listFields(withClientValues(fallbackDocument, CLIENT_REGISTRY[client]))
          .filter((entry) => isFormScreen(entry.path.slice(0, entry.path.indexOf('.'))) && entry.field.validation)
          .map((entry) => [entry.path, entry.field.validation]),
      );
    const textOnly = (value: object) => Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'callingCode'));
    const india = rules('default');
    const textRuleKeys = ['inputType', 'allowedSymbols', 'minLength', 'maxLength', 'pattern'];
    const withTextRules = Object.keys(india).filter((path) => Object.keys(india[path] ?? {}).some((key) => textRuleKeys.includes(key)));
    expect(withTextRules).toEqual([
      'registration.personal.mobileNumber',
      'registration.personal.alternateMobileNumber',
      'registration.address.villageTownCity',
      'registration.address.postalCode',
      'visitDetails.admission.hospitalId',
      'visitDetails.admission.bedNumber',
      'visitDetails.obstetricHistory.riskFactorsOther',
    ]);
    expect(india['registration.address.villageTownCity']).toEqual({ pattern: "^\\p{L}[\\p{L}\\p{M} '-]*$" });
    expect(india['registration.personal.mobileNumber']).toEqual({ inputType: 'Number', minLength: 10, maxLength: 10, callingCode: '+91' });
    expect(india['registration.address.postalCode']).toEqual({ inputType: 'Number', minLength: 6, maxLength: 6 });
    expect(india['visitDetails.admission.hospitalId']).toMatchObject({ inputType: 'Alphanumeric', minLength: 1, maxLength: 10 });
    expect(india['visitDetails.admission.bedNumber']).toMatchObject({ inputType: 'Alphanumeric', minLength: 1, maxLength: 3 });
    const nepal = rules('nepal');
    expect(nepal['registration.personal.mobileNumber']).toEqual({ inputType: 'Number', minLength: 10, maxLength: 10, callingCode: '+977' });
    expect(textOnly(nepal['registration.address.postalCode'] ?? {})).toEqual({ inputType: 'Number', minLength: 5, maxLength: 5 });
  });

  it('runs on the Android ranges, alert thresholds and risk numbers, from clinical-rules', () => {
    const config = resolveFallback('default');
    for (const stage of ['stage1', 'stage2'] as const) {
      for (const id of Object.keys(BASE_RANGES) as RangeId[]) {
        expect([config.ranges[stage][id].min, config.ranges[stage][id].max]).toEqual([BASE_RANGES[id].min, BASE_RANGES[id].max]);
      }
      expect(config.alerts[stage]).toEqual(ALERT_THRESHOLDS);
    }
    expect(config.riskScore).toEqual(RISK_SCORE);
  });

  it('carries none of the numbers clinical-rules owns, so it can never override a client profile', () => {
    for (const stage of ['stage1', 'stage2'] as const) {
      for (const entry of fallbackDocument.screens[stage].fields) {
        const items: { key: string; validation?: Record<string, unknown>; alert?: unknown }[] = [entry, ...((entry as { inputs?: [] }).inputs ?? [])];
        for (const item of items) {
          if (item.key in BASE_RANGES) {
            expect({ at: `${stage}.${item.key}`, numbers: Object.keys(item.validation ?? {}).filter((key) => ['min', 'max', 'unit', 'decimals'].includes(key)) }).toEqual({ at: `${stage}.${item.key}`, numbers: [] });
          }
          if (item.key in ALERT_THRESHOLDS) expect({ at: `${stage}.${item.key}`, alert: item.alert }).toEqual({ at: `${stage}.${item.key}`, alert: undefined });
        }
      }
    }
    expect(fallbackDocument.riskScore).toBeNull();
  });

  it('uses only option values the package stores', () => {
    const config = resolveFallback('default');
    for (const definition of getStage1And2Fields()) {
      if (definition.input.kind !== 'select') continue;
      const stored = new Set(definition.input.options.map((option) => option.value));
      const sent = config.fields[`stage1.${definition.id}` as keyof typeof config.fields];
      for (const option of sent?.options ?? []) {
        expect({ field: definition.id, value: option.value, known: stored.has(option.value) }).toEqual({
          field: definition.id,
          value: option.value,
          known: true,
        });
      }
    }
  });

  it('lists the package medicine catalogue', () => {
    const medicines = resolveFallback('default').document.masterData.medicines;
    expect(medicines.map(({ isEnabled: _enabled, ...medicine }) => medicine)).toEqual([...MEDICINE_CATALOGUE]);
  });
});

describe('@ezazi/schemas examples/publishedConfig.example.json', () => {
  it('is a document the app accepts as sent, with English label overrides', () => {
    const result = resolveWithFallback(example, 'default');
    if (result.kind !== 'resolved') throw new Error(JSON.stringify(result.issues));
    expect(result.issues).toEqual([]);
    expect(result.config.configVersion).toBe(1);
    expect(result.config.fields['stage1.pulse'].label).toEqual({ en: 'Pulse' });
  });
});
