import { describe, it, expect } from 'vitest';
import { DELIVERY_FIELD_ID, DELIVERY_SECTION_ID, DELIVERY_CONCEPT_KEY } from '../../constants';
import { DELIVERY_FIELDS, DELIVERY_SECTIONS, getDeliveryField, getDeliverySectionFields } from '../deliveryFields';

// Android's arrays, copied literally from res/values/arrays_ezazi.xml (whitelabel-master 4a010a3). The micro sign is
// U+00B5 (bytes C2 B5), written as an escape so an editor cannot swap it for the Greek mu.
const ANDROID = {
  mode: ['Normal Vaginal Delivery', 'Normal Vaginal Delivery with Episiotomy', 'Ventouse Assisted Vaginal Delivery', 'Forceps Assisted Vaginal Delivery', 'Other'],
  degree: ['First Degree', 'Second Degree', 'Third Degree', 'Fourth Degree'],
  placenta: ['Complete', 'Retained'],
  amtsl: [
    'None',
    'Oxytocin 10 IU intramuscular (IM)',
    'Oxytocin 10 IU slow intravenous (IV)',
    'Misoprostol 200 µg Oral',
    'Misoprostol 400 µg Oral',
    'Misoprostol 600 µg Oral',
    'Tranexamic acid 1 g (100 mg/1 ml) slow intravenous (IV)',
    'Methylergometrine Injection',
    'Carbetocin 100 µg intramuscular (IM)',
    'Carbetocin 100 µg intravenous (IV)',
    'Other',
  ],
  birth: ['Live Birth', 'Stillbirth'],
  stillbirth: ['Fresh', 'Macerated'],
  sex: ['Female', 'Male', 'Ambiguous'],
  apgar: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  gestation: ['Full-term', 'Pre-term', 'IUGR', 'Post-term'],
  anomaly: [
    'Oro-facial clefts (Cleft lip/cleft palate)',
    'Neural tube defects',
    'Congenital talipes equinovarus (CTEV/Clubfoot)',
    'Limb reduction defects',
    'Hypospadias',
    'Exomphalos',
    'Omphalocele',
    'Gastroschisis',
    'Imperforate anus',
    'Other',
  ],
  yesNo: ['Yes', 'No'],
};

const optionsOf = (id: (typeof DELIVERY_FIELD_ID)[keyof typeof DELIVERY_FIELD_ID]): string[] => {
  const input = getDeliveryField(id).input;
  if (!('options' in input)) throw new Error(`${id} has no options`);
  return input.options.map((o) => o.value);
};

describe('option lists are Android’s, in Android’s order, byte for byte', () => {
  const F = DELIVERY_FIELD_ID;
  it.each([
    [F.MODE_OF_DELIVERY, ANDROID.mode],
    [F.PERINEAL_TEAR_DEGREE, ANDROID.degree],
    [F.PLACENTA_STATUS, ANDROID.placenta],
    [F.AMTSL, ANDROID.amtsl],
    [F.BIRTH_TYPE, ANDROID.birth],
    [F.STILLBIRTH_TYPE, ANDROID.stillbirth],
    [F.SEX, ANDROID.sex],
    [F.APGAR_1_MIN, ANDROID.apgar],
    [F.APGAR_5_MIN, ANDROID.apgar],
    [F.GESTATION, ANDROID.gestation],
    [F.CONGENITAL_ANOMALY_TYPES, ANDROID.anomaly],
    [F.PERINEAL_TEAR, ANDROID.yesNo],
    [F.PLACENTA_ABNORMALITY, ANDROID.yesNo],
    [F.RESUSCITATION, ANDROID.yesNo],
    [F.SKIN_TO_SKIN, ANDROID.yesNo],
    [F.BREASTFED_FIRST_HOUR, ANDROID.yesNo],
    [F.CONGENITAL_ANOMALY, ANDROID.yesNo],
  ] as const)('%s', (id, expected) => {
    expect(optionsOf(id)).toEqual(expected);
  });

  it('keeps the micro sign as U+00B5, never the Greek mu U+03BC', () => {
    const joined = optionsOf(F.AMTSL).join('');
    expect(joined).toContain('µ');
    expect(joined).not.toContain('μ');
  });

  it('AMTSL "None" is the exclusive option and only AMTSL has one', () => {
    for (const field of DELIVERY_FIELDS) {
      const exclusive = field.input.kind === 'multiSelect' ? field.input.exclusiveValue : undefined;
      expect(exclusive).toBe(field.id === F.AMTSL ? 'None' : undefined);
    }
  });
});

describe('field list', () => {
  it('lists the 26 inputs once each, in Android’s layout order', () => {
    expect(DELIVERY_FIELDS.map((f) => f.id)).toEqual([
      'dateOfDelivery', 'timeOfDelivery', 'modeOfDelivery', 'modeOfDeliveryOther', 'perinealTear', 'perinealTearDegree',
      'placentaStatus', 'placentaDate', 'placentaTime', 'placentaAbnormality', 'placentaAbnormalityDetails', 'amtsl', 'amtslOther',
      'birthType', 'stillbirthType', 'sex', 'apgar1Min', 'apgar5Min', 'resuscitation', 'birthWeight', 'skinToSkin',
      'breastfedFirstHour', 'gestation', 'congenitalAnomaly', 'congenitalAnomalyTypes', 'congenitalAnomalyOther',
    ]);
    expect(new Set(DELIVERY_FIELDS.map((f) => f.id)).size).toBe(Object.values(DELIVERY_FIELD_ID).length);
  });

  it('has the three sections in order, with 6 / 7 / 13 inputs', () => {
    expect(DELIVERY_SECTIONS.map((s) => s.id)).toEqual(Object.values(DELIVERY_SECTION_ID));
    expect(Object.values(DELIVERY_SECTION_ID).map((id) => getDeliverySectionFields(id).length)).toEqual([6, 7, 13]);
  });

  it('stores every main input under one concept; the "Please specify" texts and the stillbirth type under none', () => {
    const nullKeys = DELIVERY_FIELDS.filter((f) => f.conceptKey === null).map((f) => f.id);
    expect(nullKeys).toEqual(['modeOfDeliveryOther', 'placentaAbnormalityDetails', 'amtslOther', 'stillbirthType', 'congenitalAnomalyTypes', 'congenitalAnomalyOther', ]);
    // 6 detail inputs have no concept; the other 20 map to the 20 concepts, each used once
    const keys = DELIVERY_FIELDS.map((f) => f.conceptKey).filter((k) => k !== null);
    expect(new Set(keys).size).toBe(Object.keys(DELIVERY_CONCEPT_KEY).length);
  });

  it('requirements: Android’s mandatory set, birth weight and gestation only for a Live Birth, the abnormality optional', () => {
    const req = (id: string) => DELIVERY_FIELDS.find((f) => f.id === id)?.required;
    for (const id of ['dateOfDelivery', 'timeOfDelivery', 'modeOfDelivery', 'perinealTear', 'placentaStatus', 'placentaDate', 'placentaTime', 'amtsl', 'birthType', 'sex', 'congenitalAnomaly']) {
      expect(req(id)).toBe('always');
    }
    for (const id of ['birthWeight', 'gestation', 'apgar1Min', 'apgar5Min', 'resuscitation', 'skinToSkin', 'breastfedFirstHour']) {
      expect(req(id)).toBe('liveBirth');
    }
    expect(req('placentaAbnormality')).toBe('optional');
    expect(req('stillbirthType')).toBe('optional');
  });

  it('birth weight: digits only, 5 of them, and no value range', () => {
    const input = getDeliveryField(DELIVERY_FIELD_ID.BIRTH_WEIGHT).input;
    expect(input).toEqual({ kind: 'integerText', limits: { kind: 'integer', maxDigits: 5 } });
  });

  it('is deep-frozen and throws for an unknown id', () => {
    expect(Object.isFrozen(DELIVERY_FIELDS)).toBe(true);
    expect(Object.isFrozen(DELIVERY_FIELDS[0])).toBe(true);
    expect(() => getDeliveryField('nope' as never)).toThrow();
  });
});
