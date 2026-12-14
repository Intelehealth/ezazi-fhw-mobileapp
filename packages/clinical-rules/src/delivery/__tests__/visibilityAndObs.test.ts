import { describe, it, expect } from 'vitest';
import { DELIVERY_FIELD_ID as F, DELIVERY_CONCEPT_KEY as C, DELIVERY_VALUE as V } from '../../constants';
import { buildDeliveryObs } from '../buildDeliveryObs';
import { getVisibleDeliveryFields, isDeliveryFieldVisible } from '../visibility';
import type { DeliveryInput } from '../types';
import { LIVE_BIRTH_FORM, STILLBIRTH_FORM } from './fixtures';

const withForm = (patch: DeliveryInput, base: DeliveryInput = LIVE_BIRTH_FORM): DeliveryInput => ({ ...base, ...patch });
const valueOf = (input: DeliveryInput, key: string) => buildDeliveryObs(input).find((o) => o.conceptKey === key)?.value;

describe('visibility', () => {
  it('the always-on inputs are always shown, including birth weight and gestation for a Stillbirth (Android keeps them on screen)', () => {
    for (const form of [{}, LIVE_BIRTH_FORM, STILLBIRTH_FORM]) {
      for (const id of [F.DATE_OF_DELIVERY, F.MODE_OF_DELIVERY, F.AMTSL, F.BIRTH_TYPE, F.SEX, F.BIRTH_WEIGHT, F.GESTATION, F.CONGENITAL_ANOMALY]) {
        expect(isDeliveryFieldVisible(id, form)).toBe(true);
      }
    }
  });
  it('tear Yes shows the degree', () => {
    expect(isDeliveryFieldVisible(F.PERINEAL_TEAR_DEGREE, withForm({ [F.PERINEAL_TEAR]: V.YES }))).toBe(true);
    expect(isDeliveryFieldVisible(F.PERINEAL_TEAR_DEGREE, withForm({ [F.PERINEAL_TEAR]: V.NO }))).toBe(false);
    expect(isDeliveryFieldVisible(F.PERINEAL_TEAR_DEGREE, {})).toBe(false);
  });
  it('mode Other, abnormality Yes and AMTSL Other show their texts', () => {
    expect(isDeliveryFieldVisible(F.MODE_OF_DELIVERY_OTHER, withForm({ [F.MODE_OF_DELIVERY]: V.OTHER }))).toBe(true);
    expect(isDeliveryFieldVisible(F.MODE_OF_DELIVERY_OTHER, LIVE_BIRTH_FORM)).toBe(false);
    expect(isDeliveryFieldVisible(F.PLACENTA_ABNORMALITY_DETAILS, withForm({ [F.PLACENTA_ABNORMALITY]: V.YES }))).toBe(true);
    expect(isDeliveryFieldVisible(F.PLACENTA_ABNORMALITY_DETAILS, withForm({ [F.PLACENTA_ABNORMALITY]: V.NO }))).toBe(false);
    expect(isDeliveryFieldVisible(F.AMTSL_OTHER, withForm({ [F.AMTSL]: ['a', V.OTHER] }))).toBe(true);
    expect(isDeliveryFieldVisible(F.AMTSL_OTHER, withForm({ [F.AMTSL]: ['a'] }))).toBe(false);
  });
  it('the five live-only inputs show from the start (no type picked) and for a Live Birth, and hide only for a Stillbirth (U 670-702)', () => {
    const liveOnly = [F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR];
    for (const id of liveOnly) {
      expect(isDeliveryFieldVisible(id, LIVE_BIRTH_FORM)).toBe(true);
      expect(isDeliveryFieldVisible(id, STILLBIRTH_FORM)).toBe(false);
      expect(isDeliveryFieldVisible(id, {})).toBe(true);
      expect(isDeliveryFieldVisible(id, { [F.BIRTH_TYPE]: '' })).toBe(true);
    }
    expect(isDeliveryFieldVisible(F.STILLBIRTH_TYPE, {})).toBe(false);
    expect(isDeliveryFieldVisible(F.STILLBIRTH_TYPE, STILLBIRTH_FORM)).toBe(true);
    expect(isDeliveryFieldVisible(F.STILLBIRTH_TYPE, LIVE_BIRTH_FORM)).toBe(false);
  });
  it('anomaly Yes shows the list; Other in it shows the text; the text hides again when the question flips to No', () => {
    const yes = withForm({ [F.CONGENITAL_ANOMALY]: V.YES, [F.CONGENITAL_ANOMALY_TYPES]: [V.OTHER] });
    expect(isDeliveryFieldVisible(F.CONGENITAL_ANOMALY_TYPES, yes)).toBe(true);
    expect(isDeliveryFieldVisible(F.CONGENITAL_ANOMALY_OTHER, yes)).toBe(true);
    const flipped = withForm({ [F.CONGENITAL_ANOMALY]: V.NO, [F.CONGENITAL_ANOMALY_TYPES]: [V.OTHER] });
    expect(isDeliveryFieldVisible(F.CONGENITAL_ANOMALY_TYPES, flipped)).toBe(false);
    expect(isDeliveryFieldVisible(F.CONGENITAL_ANOMALY_OTHER, flipped)).toBe(false);
  });
  it('lists the shown inputs in layout order', () => {
    expect(getVisibleDeliveryFields(LIVE_BIRTH_FORM).map((f) => f.id)).toEqual([
      'dateOfDelivery', 'timeOfDelivery', 'modeOfDelivery', 'perinealTear', 'placentaStatus', 'placentaDate', 'placentaTime',
      'placentaAbnormality', 'amtsl', 'birthType', 'sex', 'apgar1Min', 'apgar5Min', 'resuscitation', 'birthWeight', 'skinToSkin',
      'breastfedFirstHour', 'gestation', 'congenitalAnomaly',
    ]);
  });
});

describe('buildDeliveryObs (DeliveryDetailsObsMapper 34-60)', () => {
  it('a live-only answer is never stored for a Stillbirth, nor while no birth type is picked (hidden or not Live: not saved)', () => {
    const live = [F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR].map((id) => id as string);
    const stored = (input: DeliveryInput) => buildDeliveryObs(input).map((o) => o.fieldId as string);
    const typed = withForm({ [F.BIRTH_TYPE]: V.STILLBIRTH });
    for (const id of live) expect(stored(typed)).not.toContain(id);
    const unanswered: DeliveryInput = { ...LIVE_BIRTH_FORM, [F.BIRTH_TYPE]: null };
    for (const id of live) expect(stored(unanswered)).not.toContain(id);
  });
  it('a Live Birth writes Android’s 18 obs in its order', () => {
    expect(buildDeliveryObs(LIVE_BIRTH_FORM)).toEqual([
      { fieldId: F.DATE_OF_DELIVERY, conceptKey: C.DATE_OF_DELIVERY, value: '09/12/2026' },
      { fieldId: F.TIME_OF_DELIVERY, conceptKey: C.TIME_OF_DELIVERY, value: '15:00' },
      { fieldId: F.MODE_OF_DELIVERY, conceptKey: C.MODE_OF_DELIVERY, value: 'Normal Vaginal Delivery' },
      { fieldId: F.PERINEAL_TEAR, conceptKey: C.PERINEAL_TEAR, value: 'No' },
      { fieldId: F.PLACENTA_STATUS, conceptKey: C.PLACENTA_MEMBRANE_STATUS, value: 'Complete' },
      { fieldId: F.PLACENTA_DATE, conceptKey: C.PLACENTA_DELIVERY_DATE, value: '09/12/2026' },
      { fieldId: F.PLACENTA_TIME, conceptKey: C.PLACENTA_DELIVERY_TIME, value: '15:20' },
      { fieldId: F.AMTSL, conceptKey: C.MEDICATIONS_AMTSL, value: 'Oxytocin 10 IU intramuscular (IM)' },
      { fieldId: F.BIRTH_TYPE, conceptKey: C.BIRTH_TYPE, value: 'Live Birth' },
      { fieldId: F.SEX, conceptKey: C.SEX, value: 'Female' },
      { fieldId: F.GESTATION, conceptKey: C.GESTATION, value: 'Full-term' },
      { fieldId: F.APGAR_1_MIN, conceptKey: C.APGAR_1_MIN, value: '8' },
      { fieldId: F.APGAR_5_MIN, conceptKey: C.APGAR_5_MIN, value: '9' },
      { fieldId: F.BIRTH_WEIGHT, conceptKey: C.BIRTH_WEIGHT, value: '3100' },
      { fieldId: F.SKIN_TO_SKIN, conceptKey: C.SKIN_CONTACT, value: 'Yes' },
      { fieldId: F.BREASTFED_FIRST_HOUR, conceptKey: C.BREASTFED_FIRSTHOUR, value: 'Yes' },
      { fieldId: F.CONGENITAL_ANOMALY, conceptKey: C.CONGENITAL_ANOMALY, value: '{ "CONGENITAL_ANOMALY": "No" }' },
      { fieldId: F.RESUSCITATION, conceptKey: C.RESUSCITATION, value: 'No' },
    ]);
  });

  it('a Stillbirth writes only the shared obs plus birth weight and the anomaly, never APGAR, resuscitation, skin-to-skin or breastfeeding', () => {
    const keys = buildDeliveryObs(STILLBIRTH_FORM).map((o) => o.conceptKey);
    expect(keys).toEqual([
      C.DATE_OF_DELIVERY, C.TIME_OF_DELIVERY, C.MODE_OF_DELIVERY, C.PERINEAL_TEAR, C.PLACENTA_MEMBRANE_STATUS,
      C.PLACENTA_DELIVERY_DATE, C.PLACENTA_DELIVERY_TIME, C.MEDICATIONS_AMTSL, C.BIRTH_TYPE, C.SEX, C.GESTATION,
      C.BIRTH_WEIGHT, C.CONGENITAL_ANOMALY,
    ]);
    expect(valueOf(STILLBIRTH_FORM, C.BIRTH_TYPE)).toBe('Stillbirth-Fresh');
  });

  it('a Stillbirth without a type stays "Stillbirth"; without a weight it writes none', () => {
    expect(valueOf(withForm({ [F.STILLBIRTH_TYPE]: null }, STILLBIRTH_FORM), C.BIRTH_TYPE)).toBe('Stillbirth');
    expect(valueOf(withForm({ [F.BIRTH_WEIGHT]: '' }, STILLBIRTH_FORM), C.BIRTH_WEIGHT)).toBeUndefined();
  });

  it('skips empty values and the unanswered abnormality (mapper 20)', () => {
    const keys = buildDeliveryObs(withForm({ [F.PLACENTA_ABNORMALITY]: null, [F.GESTATION]: '' })).map((o) => o.conceptKey);
    expect(keys).not.toContain(C.PLACENTA_CORD_ABNORMALITY);
    expect(keys).not.toContain(C.GESTATION);
  });

  it('stores the "Other" texts inside their value', () => {
    const form = withForm({
      [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: 'Breech',
      [F.PLACENTA_ABNORMALITY]: V.YES, [F.PLACENTA_ABNORMALITY_DETAILS]: 'Velamentous cord',
      [F.AMTSL]: ['Misoprostol 600 µg Oral', V.OTHER], [F.AMTSL_OTHER]: 'Ergometrine',
      [F.CONGENITAL_ANOMALY]: V.YES, [F.CONGENITAL_ANOMALY_TYPES]: ['Hypospadias', V.OTHER], [F.CONGENITAL_ANOMALY_OTHER]: 'Rare',
    });
    expect(valueOf(form, C.MODE_OF_DELIVERY)).toBe('Other - Breech');
    expect(valueOf(form, C.PLACENTA_CORD_ABNORMALITY)).toBe('Yes - Velamentous cord');
    expect(valueOf(form, C.MEDICATIONS_AMTSL)).toBe('Misoprostol 600 µg Oral, Other - Ergometrine');
    expect(valueOf(form, C.CONGENITAL_ANOMALY)).toBe(
      '{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["Hypospadias", "Other"], "other_text": "Rare" }',
    );
  });

  it('trims typed text as Android does (Java trim)', () => {
    const form = withForm({ [F.BIRTH_WEIGHT]: ' 3100 ', [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: '  Breech  ' });
    expect(valueOf(form, C.BIRTH_WEIGHT)).toBe('3100');
    expect(valueOf(form, C.MODE_OF_DELIVERY)).toBe('Other - Breech');
  });

  describe('deviation: an input the form hides is never stored (Android stored a stale one, A 434)', () => {
    it('degree after Yes then No', () => {
      expect(valueOf(withForm({ [F.PERINEAL_TEAR]: V.NO, [F.PERINEAL_TEAR_DEGREE]: 'Third Degree' }), C.DEGREE_OF_PERINEAL_TEAR)).toBeUndefined();
      expect(valueOf(withForm({ [F.PERINEAL_TEAR]: V.YES, [F.PERINEAL_TEAR_DEGREE]: 'Third Degree' }), C.DEGREE_OF_PERINEAL_TEAR)).toBe('Third Degree');
    });
    it('"Other" texts after the choice changed', () => {
      expect(valueOf(withForm({ [F.MODE_OF_DELIVERY_OTHER]: 'stale' }), C.MODE_OF_DELIVERY)).toBe('Normal Vaginal Delivery');
      expect(valueOf(withForm({ [F.PLACENTA_ABNORMALITY]: V.NO, [F.PLACENTA_ABNORMALITY_DETAILS]: 'stale' }), C.PLACENTA_CORD_ABNORMALITY)).toBe('No');
      expect(valueOf(withForm({ [F.AMTSL_OTHER]: 'stale' }), C.MEDICATIONS_AMTSL)).toBe('Oxytocin 10 IU intramuscular (IM)');
    });
    it('anomaly types and text after Yes then No', () => {
      const flipped = withForm({ [F.CONGENITAL_ANOMALY]: V.NO, [F.CONGENITAL_ANOMALY_TYPES]: ['Hypospadias'], [F.CONGENITAL_ANOMALY_OTHER]: 'stale' });
      expect(valueOf(flipped, C.CONGENITAL_ANOMALY)).toBe('{ "CONGENITAL_ANOMALY": "No" }');
    });
    it('the stillbirth type after switching back to Live Birth', () => {
      expect(valueOf(withForm({ [F.STILLBIRTH_TYPE]: V.FRESH }), C.BIRTH_TYPE)).toBe('Live Birth');
    });
    it('live-only values after switching to Stillbirth', () => {
      const keys = buildDeliveryObs({ ...STILLBIRTH_FORM, [F.APGAR_1_MIN]: '8', [F.RESUSCITATION]: V.YES }).map((o) => o.conceptKey);
      expect(keys).not.toContain(C.APGAR_1_MIN);
      expect(keys).not.toContain(C.RESUSCITATION);
    });
  });

  it('writes nothing for an empty form', () => {
    expect(buildDeliveryObs({})).toEqual([]);
  });
});
