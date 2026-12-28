import example from '@ezazi/schemas/examples/publishedConfig.example.json';
import { resolveWithFallback } from '../runtime/fallback';
import { toFieldView } from '../fieldView';

/** The Phase 1 response (the schemas example) read through the app's resolver. */
function resolve(sent: unknown) {
  const result = resolveWithFallback(sent, 'default');
  if (result.kind !== 'resolved') throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('the Phase 1 response document', () => {
  it('resolves with no issues over the app fallback', () => {
    expect(resolve(example).issues).toEqual([]);
  });

  it('keeps its date, time and interval limits, in the shape the app reads', () => {
    const { fields } = resolve(example).config;
    expect(fields['visitDetails.admission.admissionDate'].validation).toMatchObject({ minDate: { value: -10, unit: 'days' }, maxDate: { value: 0, unit: 'days' } });
    expect(fields['visitDetails.labourDetails.rupturedMembranesDate'].validation?.minDate).toBeUndefined(); // only "not in the future", as Android
    expect(fields['stage3.placentaAndMembranes.placentaDeliveryTime'].validation).toMatchObject({
      minTime: { field: 'stage3.deliveryDetails.deliveryTime' },
      interval: { from: 'stage3.deliveryDetails.deliveryTime', maxMinutes: 60, warnAfterMinutes: 30 },
    });
  });

  it('keeps inputType, the care team and the parity rule', () => {
    const { config } = resolve(example);
    expect(config.fields['visitDetails.admission.hospitalId'].validation?.inputType).toBe('Alphanumeric');
    expect(config.fields['registration.personal.mobileNumber'].validation?.inputType).toBe('Number');
    expect(config.document.screens.visitDetails.careTeam.slots.map((slot) => slot.displayOrder)).toEqual([1, 2]);
    expect(config.document.screens.visitDetails.parityVsAge).toEqual({
      isEnabled: true,
      minAgeOfFirstPregnancyYears: 12,
      minIntervalBetweenPregnanciesMonths: 12,
    });
  });

  it('may carry only the three tabs: everything else comes from the app fallback, with no issue', () => {
    const { screens } = example;
    const threeTabs = {
      schemaVersion: 1,
      configVersion: 2,
      screens: { registration: screens.registration, visitDetails: screens.visitDetails, stage3: screens.stage3, stage4: screens.stage4, stage4End: screens.stage4End },
    };
    const result = resolve(threeTabs);
    expect(result.issues).toEqual([]);
    expect(Object.keys(result.config.fields).filter((path) => path.startsWith('stage1.'))).toHaveLength(24);
    expect(result.config.document.auth.passwordPolicy.minLength).toBe(8);
  });

  it('is refused without its version numbers', () => {
    expect(resolveWithFallback({ screens: example.screens }, 'default').kind).toBe('rejected');
  });

  it('is read as a document of the same shape the fallback already is', () => {
    const fallback = resolveWithFallback(null, 'default');
    if (fallback.kind !== 'resolved') throw new Error('rejected');
    expect(Object.keys(fallback.config.document.screens.visitDetails).sort()).toEqual(['careTeam', 'parityVsAge', 'sections']);
    expect(fallback.config.document.profile).toEqual({ id: 'default', clientName: 'Default', countryCode: null, updatedAt: null });
  });
});

describe('FieldView.limits', () => {
  const { config } = resolve(example);

  it('hands a screen the date limits of a field as sent', () => {
    const view = toFieldView(config, 'visitDetails.obstetricHistory.lmp', 'en');
    expect(view.limits).toEqual({ minDate: { value: -44, unit: 'weeks' }, maxDate: { value: 0, unit: 'days' } });
  });

  it('is null for a field with no date, time or interval limit', () => {
    expect(toFieldView(config, 'visitDetails.admission.hospitalId', 'en').limits).toBeNull();
    expect(toFieldView(config, 'visitDetails.labourDetails.labourOnset', 'en').limits).toBeNull();
  });

  it('keeps the text rules and the limits apart', () => {
    const view = toFieldView(config, 'registration.personal.dateOfBirth', 'en');
    expect(view.limits).toEqual({ maxDate: { value: -13, unit: 'years' } });
    expect(view.validation?.inputType).toBeUndefined();   // a date has no text input type
  });
});
