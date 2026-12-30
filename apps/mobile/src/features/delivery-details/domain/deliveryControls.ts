import { DELIVERY_FIELD_ID as F } from '@ezazi/clinical-rules';
import type { DeliveryFieldId } from '@ezazi/clinical-rules';

/**
 * How each input is drawn (Figma "Delivery Details"). The package says WHAT an input is (a select of these options, a
 * list, a date); this says which control shows it. `dropdown`: the search card; `chips`: option buttons;
 * `apgar`: the 0-10 grid. Everything else follows from the input's kind.
 */
export type DeliveryControl = 'date' | 'time' | 'dropdown' | 'multiDropdown' | 'chips' | 'apgar' | 'weight' | 'text';

export const DELIVERY_CONTROL: Readonly<Record<DeliveryFieldId, DeliveryControl>> = {
  [F.DATE_OF_DELIVERY]: 'date',
  [F.TIME_OF_DELIVERY]: 'time',
  [F.MODE_OF_DELIVERY]: 'dropdown',
  [F.MODE_OF_DELIVERY_OTHER]: 'text',
  [F.PERINEAL_TEAR]: 'chips',
  [F.PERINEAL_TEAR_DEGREE]: 'chips',
  [F.PLACENTA_STATUS]: 'chips',
  [F.PLACENTA_DATE]: 'date',
  [F.PLACENTA_TIME]: 'time',
  [F.PLACENTA_ABNORMALITY]: 'chips',
  [F.PLACENTA_ABNORMALITY_DETAILS]: 'text',
  [F.AMTSL]: 'multiDropdown',
  [F.AMTSL_OTHER]: 'text',
  [F.BIRTH_TYPE]: 'chips',
  [F.STILLBIRTH_TYPE]: 'chips',
  [F.SEX]: 'chips',
  [F.APGAR_1_MIN]: 'apgar',
  [F.APGAR_5_MIN]: 'apgar',
  [F.RESUSCITATION]: 'chips',
  [F.BIRTH_WEIGHT]: 'weight',
  [F.SKIN_TO_SKIN]: 'chips',
  [F.BREASTFED_FIRST_HOUR]: 'chips',
  [F.GESTATION]: 'chips',
  [F.CONGENITAL_ANOMALY]: 'chips',
  [F.CONGENITAL_ANOMALY_TYPES]: 'multiDropdown',
  [F.CONGENITAL_ANOMALY_OTHER]: 'text',
};

/**
 * Inputs whose CLOSED field carries a magnifier (Figma "Medications for AMTSL" 1:14839; "Mode of delivery" and
 * "Specify anomaly" draw none, 2026-12-10). The open search box always has one: the search stays (Android parity).
 */
export const DELIVERY_SEARCH_ICON: ReadonlySet<DeliveryFieldId> = new Set([F.AMTSL]);
