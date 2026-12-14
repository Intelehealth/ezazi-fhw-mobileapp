import '@/core/i18n';
import { renderHook } from '@testing-library/react-native';
import i18n from 'i18next';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import type { BirthWeightBounds } from '@ezazi/clinical-rules';

import { useDeliveryFields } from '@/core/config/published';
import { resetConfigForTests, setConfigForTests } from '@/core/config/published/testing';

import { initialDeliveryValues, type DeliveryFormValues } from '../deliveryForm';
import { collectDeliveryErrors, createDeliveryFormSchema, deliveryErrorMessage, deliveryWarningMessage, type DeliveryRuleContext } from '../deliveryForm.schema';

const t = i18n.t.bind(i18n);
const NOW = new Date(2026, 11, 9, 14, 30).getTime();

beforeEach(() => resetConfigForTests());

const contextWith = (birthWeightBounds: BirthWeightBounds = {}, activeLabourDiagnosed: string | null = '08/12/2026 21:00'): DeliveryRuleContext => {
  const { result } = renderHook(() => useDeliveryFields());
  return { activeLabourDiagnosed, birthWeightBounds, fields: result.current };
};

// A complete Live Birth: delivered 09/12 at 12:00, placenta 12:20 (picker days are YYYY-MM-DD).
const LIVE: DeliveryFormValues = {
  ...initialDeliveryValues(),
  [F.DATE_OF_DELIVERY]: '2026-12-09',
  [F.TIME_OF_DELIVERY]: '12:00',
  [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
  [F.PERINEAL_TEAR]: V.NO,
  [F.PLACENTA_STATUS]: 'Complete',
  [F.PLACENTA_DATE]: '2026-12-09',
  [F.PLACENTA_TIME]: '12:20',
  [F.AMTSL]: ['None'],
  [F.BIRTH_TYPE]: V.LIVE_BIRTH,
  [F.SEX]: 'Female',
  [F.APGAR_1_MIN]: '8',
  [F.APGAR_5_MIN]: '9',
  [F.RESUSCITATION]: V.NO,
  [F.BIRTH_WEIGHT]: '3000',
  [F.SKIN_TO_SKIN]: V.YES,
  [F.BREASTFED_FIRST_HOUR]: V.YES,
  [F.GESTATION]: 'Full-term',
  [F.CONGENITAL_ANOMALY]: V.NO,
};

const ids = (values: DeliveryFormValues, context = contextWith()) => collectDeliveryErrors(values, context, NOW).errors.map((e) => `${e.id}:${e.reason}`);

describe('collectDeliveryErrors', () => {
  it('accepts a complete Live Birth', () => {
    expect(ids(LIVE)).toEqual([]);
  });

  it('asks for everything Android asks for on an empty form, in Android\'s order', () => {
    const errors = ids(initialDeliveryValues());
    expect(errors.slice(0, 4)).toEqual([`${F.DATE_OF_DELIVERY}:mandatory`, `${F.TIME_OF_DELIVERY}:mandatory`, `${F.MODE_OF_DELIVERY}:mandatory`, `${F.PERINEAL_TEAR}:mandatory`]);
    expect(errors).toContain(`${F.PLACENTA_DATE}:mandatory`);
    expect(errors).toContain(`${F.AMTSL}:mandatory`);
    // The optional inputs are not asked for.
    expect(errors).not.toContain(`${F.PLACENTA_ABNORMALITY}:mandatory`);
    expect(errors).not.toContain(`${F.STILLBIRTH_TYPE}:mandatory`);
  });

  it('turns the picker\'s YYYY-MM-DD into the stored date before the package checks the days', () => {
    // The delivery is the current minute or later: not strictly before now (Android 171).
    expect(ids({ ...LIVE, [F.DATE_OF_DELIVERY]: '2026-12-09', [F.TIME_OF_DELIVERY]: '14:30' })).toContain(`${F.DATE_OF_DELIVERY}:future`);
    expect(ids({ ...LIVE, [F.DATE_OF_DELIVERY]: '2026-12-10' })).toContain(`${F.DATE_OF_DELIVERY}:future`);
  });

  it('keeps the active-labour rule: not before or at that time', () => {
    expect(ids({ ...LIVE, [F.DATE_OF_DELIVERY]: '2026-12-08', [F.TIME_OF_DELIVERY]: '21:00', [F.PLACENTA_DATE]: '2026-12-08', [F.PLACENTA_TIME]: '21:20' })).toContain(`${F.DATE_OF_DELIVERY}:beforeActiveLabour`);
    // No active-labour time on the visit: that check is skipped, as in Android.
    expect(ids({ ...LIVE, [F.DATE_OF_DELIVERY]: '2026-12-08', [F.TIME_OF_DELIVERY]: '21:00', [F.PLACENTA_DATE]: '2026-12-08', [F.PLACENTA_TIME]: '21:20' }, contextWith({}, null))).toEqual([]);
  });

  it('checks the placenta against the delivery: after it, within 60 minutes, not in the future', () => {
    expect(ids({ ...LIVE, [F.PLACENTA_TIME]: '12:00' })).toContain(`${F.PLACENTA_TIME}:notAfterDelivery`);
    expect(ids({ ...LIVE, [F.PLACENTA_TIME]: '13:01' })).toContain(`${F.PLACENTA_TIME}:tooLate`);
    expect(ids({ ...LIVE, [F.PLACENTA_TIME]: '13:00' })).toEqual([]);
    expect(ids({ ...LIVE, [F.PLACENTA_TIME]: '12:20', [F.PLACENTA_DATE]: '2026-12-10' })).toContain(`${F.PLACENTA_DATE}:future`);
  });

  it('warns, without blocking, when the placenta comes more than 30 minutes after the birth', () => {
    const slow = collectDeliveryErrors({ ...LIVE, [F.PLACENTA_TIME]: '12:45' }, contextWith(), NOW);
    expect(slow.errors).toEqual([]);
    expect(slow.warnings).toEqual([{ kind: 'prolongedThirdStage', minutes: 45 }]);
    expect(collectDeliveryErrors(LIVE, contextWith(), NOW).warnings).toEqual([]);
  });

  it('a Stillbirth needs sex and anomaly answers but none of the live-birth inputs', () => {
    const still: DeliveryFormValues = {
      ...LIVE,
      [F.BIRTH_TYPE]: V.STILLBIRTH,
      [F.APGAR_1_MIN]: '',
      [F.APGAR_5_MIN]: '',
      [F.RESUSCITATION]: '',
      [F.BIRTH_WEIGHT]: '',
      [F.SKIN_TO_SKIN]: '',
      [F.BREASTFED_FIRST_HOUR]: '',
      [F.GESTATION]: '',
    };
    expect(ids(still)).toEqual([]);
    expect(ids({ ...still, [F.SEX]: '' })).toEqual([`${F.SEX}:mandatory`]);
  });

  it('asks for the conditional inputs while they are shown, and a blank text does not count', () => {
    expect(ids({ ...LIVE, [F.PERINEAL_TEAR]: V.YES })).toEqual([`${F.PERINEAL_TEAR_DEGREE}:mandatory`]);
    expect(ids({ ...LIVE, [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: '   ' })).toEqual([`${F.MODE_OF_DELIVERY_OTHER}:mandatory`]);
    expect(ids({ ...LIVE, [F.AMTSL]: [V.OTHER] })).toEqual([`${F.AMTSL_OTHER}:mandatory`]);
    expect(ids({ ...LIVE, [F.CONGENITAL_ANOMALY]: V.YES })).toEqual([`${F.CONGENITAL_ANOMALY_TYPES}:mandatory`]);
    expect(ids({ ...LIVE, [F.PLACENTA_ABNORMALITY]: V.YES })).toEqual([`${F.PLACENTA_ABNORMALITY_DETAILS}:mandatory`]);
  });

  it('refuses AMTSL "None" together with another medication', () => {
    expect(ids({ ...LIVE, [F.AMTSL]: ['None', 'Oxytocin 10 IU intramuscular (IM)'] })).toEqual([`${F.AMTSL}:exclusiveOption`]);
  });

  describe('admin birth weight limits (Live Birth only)', () => {
    it('enforces them on a Live Birth, with the limits for the message', () => {
      const errors = collectDeliveryErrors({ ...LIVE, [F.BIRTH_WEIGHT]: '250' }, contextWith({ min: 300, max: 7000 }), NOW).errors;
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatchObject({ id: F.BIRTH_WEIGHT, reason: 'outOfRange', bounds: { min: 300, max: 7000 } });
      expect(ids({ ...LIVE, [F.BIRTH_WEIGHT]: '7001' }, contextWith({ min: 300, max: 7000 }))).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
      expect(ids({ ...LIVE, [F.BIRTH_WEIGHT]: '300' }, contextWith({ min: 300, max: 7000 }))).toEqual([]);
    });

    it('never blocks a small stillbirth', () => {
      const still = { ...LIVE, [F.BIRTH_TYPE]: V.STILLBIRTH, [F.BIRTH_WEIGHT]: '120' };
      expect(ids(still, contextWith({ min: 300 }))).toEqual([]);
    });

    it('has no range without the admin\'s limits (Android)', () => {
      expect(ids({ ...LIVE, [F.BIRTH_WEIGHT]: '1' })).toEqual([]);
    });
  });

  describe('an admin makes an optional input mandatory', () => {
    const makeMandatory = (section: string, key: string) =>
      setConfigForTests({ screens: { stage3: { sections: [{ key: section, fields: [{ key, isMandatory: true }] }] } } });

    it('asks for the placental or cord abnormality answer', () => {
      makeMandatory('placentaAndMembranes', 'placentaCordAbnormality');
      expect(ids(LIVE)).toEqual([`${F.PLACENTA_ABNORMALITY}:mandatory`]);
      expect(ids({ ...LIVE, [F.PLACENTA_ABNORMALITY]: V.NO })).toEqual([]);
    });

    it('asks for the type of stillbirth only on a Stillbirth', () => {
      makeMandatory('newbornDetails', 'typeOfStillbirth');
      expect(ids(LIVE)).toEqual([]);
      const still = { ...LIVE, [F.BIRTH_TYPE]: V.STILLBIRTH };
      expect(ids(still)).toEqual([`${F.STILLBIRTH_TYPE}:mandatory`]);
      expect(ids({ ...still, [F.STILLBIRTH_TYPE]: V.FRESH })).toEqual([]);
    });
  });
});

describe('messages', () => {
  it('say Android\'s texts, with the limit from the package, not typed into the text', () => {
    const [tooLate] = collectDeliveryErrors({ ...LIVE, [F.PLACENTA_TIME]: '13:30' }, contextWith(), NOW).errors;
    expect(deliveryErrorMessage(tooLate!, t)).toBe('Placenta delivery must be within 60 minutes of the delivery time');
    const [mandatory] = collectDeliveryErrors(initialDeliveryValues(), contextWith(), NOW).errors;
    expect(deliveryErrorMessage(mandatory!, t)).toBe('This field is mandatory');
    expect(deliveryWarningMessage({ kind: 'prolongedThirdStage', minutes: 45 }, t)).toBe('Prolonged third stage: placenta delivered more than 30 min after birth. Monitor for PPH');
  });

  it('write the admin\'s birth weight limits the way they were sent', () => {
    const outOfRange = (bounds: BirthWeightBounds, grams: string) =>
      deliveryErrorMessage(collectDeliveryErrors({ ...LIVE, [F.BIRTH_WEIGHT]: grams }, contextWith(bounds), NOW).errors[0]!, t);
    expect(outOfRange({ min: 300, max: 7000 }, '1')).toBe('Birth weight must be between 300 and 7000 g');
    expect(outOfRange({ min: 300 }, '1')).toBe('Birth weight must be at least 300 g');
    expect(outOfRange({ max: 7000 }, '9000')).toBe('Birth weight must be at most 7000 g');
  });
});

describe('createDeliveryFormSchema', () => {
  it('reports each Save error on its input, with its message', async () => {
    const schema = createDeliveryFormSchema(contextWith(), t);
    const result = await schema.safeParseAsync(initialDeliveryValues());
    expect(result.success).toBe(false);
    if (result.success) return;
    const paths = result.error.issues.map((issue) => issue.path[0]);
    expect(paths).toContain(F.DATE_OF_DELIVERY);
    expect(paths).toContain(F.AMTSL);
    expect(result.error.issues[0]!.message).toBe('This field is mandatory');
  });

  it('passes a form whose answers are valid', async () => {
    const schema = createDeliveryFormSchema(contextWith(), t);
    // The schema reads the clock when it runs, so give it a delivery that is certainly in the past.
    const past: DeliveryFormValues = { ...LIVE, [F.DATE_OF_DELIVERY]: '2026-12-09', [F.PLACENTA_DATE]: '2026-12-09' };
    const result = await schema.safeParseAsync({ ...past, [F.DATE_OF_DELIVERY]: '2000-01-01', [F.PLACENTA_DATE]: '2000-01-01' });
    // 2000 is before the visit's active-labour time (08/12/2026): that one error proves the days were read.
    expect(result.success).toBe(false);
    const noLabour = createDeliveryFormSchema(contextWith({}, null), t);
    expect((await noLabour.safeParseAsync({ ...past, [F.DATE_OF_DELIVERY]: '2000-01-01', [F.PLACENTA_DATE]: '2000-01-01' })).success).toBe(true);
  });
});
