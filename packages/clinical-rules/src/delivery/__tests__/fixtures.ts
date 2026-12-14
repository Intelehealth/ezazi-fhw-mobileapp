import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '../../constants';
import type { DeliveryContext } from '../validateDelivery';
import type { DeliveryInput } from '../types';

// 2026-12-09 10:30:15 UTC; with Nepal's +05:45 the wall clock reads 16:15:15.
export const NOW = Date.UTC(2026, 11, 9, 10, 30, 15);
export const NEPAL: DeliveryContext = { activeLabourDiagnosed: '09/12/2026 08:00', utcOffsetMinutes: 345 };
export const INDIA: DeliveryContext = { activeLabourDiagnosed: null, utcOffsetMinutes: 330 };

/** A complete, valid Live Birth form: delivery 15:00, placenta 15:20 (wall clock). */
export const LIVE_BIRTH_FORM: DeliveryInput = {
  [F.DATE_OF_DELIVERY]: '09/12/2026',
  [F.TIME_OF_DELIVERY]: '15:00',
  [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
  [F.PERINEAL_TEAR]: V.NO,
  [F.PLACENTA_STATUS]: 'Complete',
  [F.PLACENTA_DATE]: '09/12/2026',
  [F.PLACENTA_TIME]: '15:20',
  [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)'],
  [F.BIRTH_TYPE]: V.LIVE_BIRTH,
  [F.SEX]: 'Female',
  [F.APGAR_1_MIN]: '8',
  [F.APGAR_5_MIN]: '9',
  [F.RESUSCITATION]: V.NO,
  [F.BIRTH_WEIGHT]: '3100',
  [F.SKIN_TO_SKIN]: V.YES,
  [F.BREASTFED_FIRST_HOUR]: V.YES,
  [F.GESTATION]: 'Full-term',
  [F.CONGENITAL_ANOMALY]: V.NO,
};

/** A complete, valid Stillbirth form (no APGAR, resuscitation, skin-to-skin, breastfeeding). */
export const STILLBIRTH_FORM: DeliveryInput = {
  ...LIVE_BIRTH_FORM,
  [F.BIRTH_TYPE]: V.STILLBIRTH,
  [F.STILLBIRTH_TYPE]: V.FRESH,
  [F.APGAR_1_MIN]: null,
  [F.APGAR_5_MIN]: null,
  [F.RESUSCITATION]: null,
  [F.SKIN_TO_SKIN]: null,
  [F.BREASTFED_FIRST_HOUR]: null,
};
