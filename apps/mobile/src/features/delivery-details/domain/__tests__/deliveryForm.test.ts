import { DELIVERY_FIELDS, DELIVERY_FIELD_ID as F, DELIVERY_SECTION_ID as S, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';

import {
  DELIVERY_TAB_IDS,
  deliveryValuesDiffer,
  fromDeliveryInput,
  initialDeliveryValues,
  LOCKED_IN_EDIT,   isDateInput,
  isListInput,
  tabOfField,
  toDeliveryInput,
  withoutHiddenAnswers,
  type DeliveryFormValues,
} from '../deliveryForm';

const filled = (answers: Partial<DeliveryFormValues>): DeliveryFormValues => ({ ...initialDeliveryValues(), ...answers });

describe('initialDeliveryValues', () => {
  it('starts every input unanswered: text empty, the two multi-selects an empty list (Android has no default)', () => {
    const values = initialDeliveryValues();
    expect(Object.keys(values)).toHaveLength(DELIVERY_FIELDS.length);
    for (const field of DELIVERY_FIELDS) expect(values[field.id]).toEqual(isListInput(field.id) ? [] : '');
    expect(isListInput(F.AMTSL)).toBe(true);
    expect(isListInput(F.CONGENITAL_ANOMALY_TYPES)).toBe(true);
    expect(isListInput(F.SEX)).toBe(false);
  });
});

describe('toDeliveryInput', () => {
  it('stores the two dates as Android\'s dd/MM/yyyy and leaves times and everything else as typed', () => {
    const input = toDeliveryInput(filled({ [F.DATE_OF_DELIVERY]: '2026-12-09', [F.PLACENTA_DATE]: '2026-12-10', [F.TIME_OF_DELIVERY]: '23:55', [F.SEX]: 'Female' }));
    expect(input[F.DATE_OF_DELIVERY]).toBe('09/12/2026');
    expect(input[F.PLACENTA_DATE]).toBe('10/12/2026');
    expect(input[F.TIME_OF_DELIVERY]).toBe('23:55');
    expect(input[F.SEX]).toBe('Female');
    expect(isDateInput(F.DATE_OF_DELIVERY) && isDateInput(F.PLACENTA_DATE) && !isDateInput(F.TIME_OF_DELIVERY)).toBe(true);
  });

  it('keeps an empty date empty and a list a list', () => {
    const input = toDeliveryInput(filled({ [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)', V.OTHER] }));
    expect(input[F.DATE_OF_DELIVERY]).toBe('');
    expect(input[F.AMTSL]).toEqual(['Oxytocin 10 IU intramuscular (IM)', V.OTHER]);
  });
});

describe('withoutHiddenAnswers (a hidden input keeps no answer)', () => {
  it('clears the tear degree when the tear is No, and keeps it when Yes', () => {
    expect(withoutHiddenAnswers(filled({ [F.PERINEAL_TEAR]: V.NO, [F.PERINEAL_TEAR_DEGREE]: 'First Degree' }))[F.PERINEAL_TEAR_DEGREE]).toBe('');
    expect(withoutHiddenAnswers(filled({ [F.PERINEAL_TEAR]: V.YES, [F.PERINEAL_TEAR_DEGREE]: 'First Degree' }))[F.PERINEAL_TEAR_DEGREE]).toBe('First Degree');
  });

  it('clears the "Other" texts when Other is no longer picked', () => {
    const values = withoutHiddenAnswers(
      filled({
        [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
        [F.MODE_OF_DELIVERY_OTHER]: 'x',
        [F.AMTSL]: ['None'],
        [F.AMTSL_OTHER]: 'y',
        [F.PLACENTA_ABNORMALITY]: V.NO,
        [F.PLACENTA_ABNORMALITY_DETAILS]: 'z',
      }),
    );
    expect(values[F.MODE_OF_DELIVERY_OTHER]).toBe('');
    expect(values[F.AMTSL_OTHER]).toBe('');
    expect(values[F.PLACENTA_ABNORMALITY_DETAILS]).toBe('');
  });

  it('keeps an "Other" text while its Other is picked', () => {
    const values = withoutHiddenAnswers(filled({ [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: 'Vacuum', [F.AMTSL]: [V.OTHER, 'None'], [F.AMTSL_OTHER]: 'Misc' }));
    expect(values[F.MODE_OF_DELIVERY_OTHER]).toBe('Vacuum');
    expect(values[F.AMTSL_OTHER]).toBe('Misc');
  });

  it('a Stillbirth clears the live-birth inputs and a Live Birth clears the stillbirth type; weight and gestation stay', () => {
    const live = filled({
      [F.BIRTH_TYPE]: V.STILLBIRTH,
      [F.STILLBIRTH_TYPE]: V.FRESH,
      [F.APGAR_1_MIN]: '7',
      [F.APGAR_5_MIN]: '8',
      [F.RESUSCITATION]: V.YES,
      [F.SKIN_TO_SKIN]: V.YES,
      [F.BREASTFED_FIRST_HOUR]: V.YES,
      [F.BIRTH_WEIGHT]: '2900',
      [F.GESTATION]: 'Full-term',
    });
    const stillbirth = withoutHiddenAnswers(live);
    for (const id of [F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR]) expect(stillbirth[id]).toBe('');
    expect(stillbirth[F.STILLBIRTH_TYPE]).toBe(V.FRESH);
    expect(stillbirth[F.BIRTH_WEIGHT]).toBe('2900');
    expect(stillbirth[F.GESTATION]).toBe('Full-term');

    expect(withoutHiddenAnswers({ ...live, [F.BIRTH_TYPE]: V.LIVE_BIRTH })[F.STILLBIRTH_TYPE]).toBe('');
  });

  it('clears the whole anomaly chain when the answer is No', () => {
    const values = withoutHiddenAnswers(
      filled({ [F.CONGENITAL_ANOMALY]: V.NO, [F.CONGENITAL_ANOMALY_TYPES]: [V.OTHER], [F.CONGENITAL_ANOMALY_OTHER]: 'rare' }),
    );
    expect(values[F.CONGENITAL_ANOMALY_TYPES]).toEqual([]);
    expect(values[F.CONGENITAL_ANOMALY_OTHER]).toBe('');
  });

  it('returns the same object when nothing is hidden and answered', () => {
    const values = filled({ [F.SEX]: 'Male' });
    expect(withoutHiddenAnswers(values)).toBe(values);
  });
});

describe('tabs', () => {
  it('are the package\'s three sections, in order, and every input belongs to one of them', () => {
    expect(DELIVERY_TAB_IDS).toEqual([S.WOMEN_DELIVERY, S.PLACENTA_AND_MEMBRANES, S.NEWBORN_DETAILS]);
    for (const field of DELIVERY_FIELDS) expect(DELIVERY_TAB_IDS).toContain(tabOfField(field.id));
    expect(tabOfField(F.PLACENTA_DATE)).toBe(S.PLACENTA_AND_MEMBRANES);
    expect(tabOfField(F.BIRTH_WEIGHT)).toBe(S.NEWBORN_DETAILS);
  });
});

describe('Edit of a saved delivery (2026-12-29)', () => {
  const filled: DeliveryFormValues = {
    ...initialDeliveryValues(),
    [F.DATE_OF_DELIVERY]: '2026-12-09',
    [F.TIME_OF_DELIVERY]: '22:05',
    [F.MODE_OF_DELIVERY]: V.OTHER,
    [F.MODE_OF_DELIVERY_OTHER]: 'Home birth',
    [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)', 'Misoprostol 200 µg Oral'],
    [F.BIRTH_TYPE]: V.STILLBIRTH,
    [F.STILLBIRTH_TYPE]: V.FRESH,
  };

  it('fromDeliveryInput is the inverse of toDeliveryInput: stored dates back to the picker day, lists kept, the rest empty', () => {
    const input = toDeliveryInput(filled);
    expect(input[F.DATE_OF_DELIVERY]).toBe('09/12/2026');
    expect(fromDeliveryInput(input)).toEqual(filled);
    expect(fromDeliveryInput({})).toEqual(initialDeliveryValues());
  });

  it('deliveryValuesDiffer sees any changed input, list order included', () => {
    expect(deliveryValuesDiffer(filled, { ...filled })).toBe(false);
    expect(deliveryValuesDiffer(filled, { ...filled, [F.SEX]: 'Male' })).toBe(true);
    expect(deliveryValuesDiffer(filled, { ...filled, [F.AMTSL]: [...(filled[F.AMTSL] as string[])].reverse() })).toBe(true);
  });

  it('locks the delivery and placenta date and time and the birth type with its stillbirth type', () => {
    expect([...LOCKED_IN_EDIT].sort()).toEqual(
      [F.DATE_OF_DELIVERY, F.TIME_OF_DELIVERY, F.PLACENTA_DATE, F.PLACENTA_TIME, F.BIRTH_TYPE, F.STILLBIRTH_TYPE].sort(),
    );
  });
});
