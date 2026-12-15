import '@/core/i18n';
import { renderHook } from '@testing-library/react-native';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import i18n from 'i18next';

import { useDeliveryField } from '@/core/config/published';
import { resetConfigForTests, setConfigForTests } from '@/core/config/published/testing';

import { deliveryOptions } from '../deliveryOptions';

const t = i18n.t.bind(i18n);

beforeEach(() => resetConfigForTests());

const optionsFor = (id: Parameters<typeof deliveryOptions>[0]) => {
  const { result } = renderHook(() => useDeliveryField(id));
  return deliveryOptions(id, result.current, 'en', t);
};

describe('deliveryOptions', () => {
  it('offers the package\'s options in Android order with Android\'s stored values', () => {
    expect(optionsFor(F.MODE_OF_DELIVERY).map((option) => option.value)).toEqual([
      'Normal Vaginal Delivery',
      'Normal Vaginal Delivery with Episiotomy',
      'Ventouse Assisted Vaginal Delivery',
      'Forceps Assisted Vaginal Delivery',
      V.OTHER,
    ]);
  });

  it('labels follow Figma where Figma differs, while the stored value stays Android\'s', () => {
    const placenta = optionsFor(F.PLACENTA_STATUS);
    expect(placenta).toEqual([
      { value: 'Complete', label: 'Yes' },
      { value: 'Retained', label: 'Retained' },
    ]);
    // 2026-12-15: the Stillbirth chip says Android's "Stillbirth" (strings.xml still_birth); the stored value is unchanged.
    expect(optionsFor(F.BIRTH_TYPE)).toEqual([
      { value: V.LIVE_BIRTH, label: 'Live Birth' },
      { value: V.STILLBIRTH, label: 'Stillbirth' },
    ]);
    expect(optionsFor(F.GESTATION).map((option) => option.value)).toEqual(['Full-term', 'Pre-term', 'IUGR', 'Post-term']);
  });

  it('lists APGAR 0 to 10 and the 10 AMTSL medicines', () => {
    expect(optionsFor(F.APGAR_1_MIN).map((option) => option.value)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(optionsFor(F.AMTSL)).toHaveLength(11);
  });

  it('follows the admin\'s label for the language but never a value', () => {
    setConfigForTests({
      screens: { stage3: { sections: [{ key: 'newbornDetails', fields: [{ key: 'sex', options: [{ value: 'Female', label: { en: 'Girl' }, isEnabled: true }] }] }] } },
    });
    const sex = optionsFor(F.SEX);
    expect(sex.map((option) => option.value)).toEqual(['Female', 'Male', 'Ambiguous']);
    expect(sex[0]!.label).toBe('Girl');
    expect(sex[1]!.label).toBe('Male');
  });

  it('has no options for an input that is not a choice', () => {
    expect(optionsFor(F.BIRTH_WEIGHT)).toEqual([]);
    expect(optionsFor(F.DATE_OF_DELIVERY)).toEqual([]);
  });
});
