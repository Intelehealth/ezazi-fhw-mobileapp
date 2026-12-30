import { deepFreeze } from '../internal/deepFreeze';

/**
 * Stage 3 = Android's Women Delivery Details form (UI: "Delivery Outcome"). Android source for every
 * name below: whitelabel-master `4a010a3`, `stage3/` (line numbers cite the CR-normalised text).
 * Input ids are this package's; the concept keys are the app constants the values are stored under.
 */

/** Form inputs in Android's layout order (`activity_women_delivery_details.xml`). */
export const DELIVERY_FIELD_ID = deepFreeze({
  DATE_OF_DELIVERY: 'dateOfDelivery',
  TIME_OF_DELIVERY: 'timeOfDelivery',
  MODE_OF_DELIVERY: 'modeOfDelivery',
  MODE_OF_DELIVERY_OTHER: 'modeOfDeliveryOther',
  PERINEAL_TEAR: 'perinealTear',
  PERINEAL_TEAR_DEGREE: 'perinealTearDegree',
  PLACENTA_STATUS: 'placentaStatus',
  PLACENTA_DATE: 'placentaDate',
  PLACENTA_TIME: 'placentaTime',
  PLACENTA_ABNORMALITY: 'placentaAbnormality',
  PLACENTA_ABNORMALITY_DETAILS: 'placentaAbnormalityDetails',
  AMTSL: 'amtsl',
  AMTSL_OTHER: 'amtslOther',
  BIRTH_TYPE: 'birthType',
  STILLBIRTH_TYPE: 'stillbirthType',
  SEX: 'sex',
  APGAR_1_MIN: 'apgar1Min',
  APGAR_5_MIN: 'apgar5Min',
  RESUSCITATION: 'resuscitation',
  BIRTH_WEIGHT: 'birthWeight',
  SKIN_TO_SKIN: 'skinToSkin',
  BREASTFED_FIRST_HOUR: 'breastfedFirstHour',
  GESTATION: 'gestation',
  CONGENITAL_ANOMALY: 'congenitalAnomaly',
  CONGENITAL_ANOMALY_TYPES: 'congenitalAnomalyTypes',
  CONGENITAL_ANOMALY_OTHER: 'congenitalAnomalyOther',
} as const);

export type DeliveryFieldId = (typeof DELIVERY_FIELD_ID)[keyof typeof DELIVERY_FIELD_ID];

/** The form's three sections (Android: "Section 1/2/3"; Figma: the three tabs). */
export const DELIVERY_SECTION_ID = deepFreeze({
  WOMEN_DELIVERY: 'womenDelivery',
  PLACENTA_AND_MEMBRANES: 'placentaAndMembranes',
  NEWBORN_DETAILS: 'newbornDetails',
} as const);

export type DeliverySectionId = (typeof DELIVERY_SECTION_ID)[keyof typeof DELIVERY_SECTION_ID];

/**
 * App concept constants (mobile `core/db/constants/obs.ts`). Same uuids as Android's
 * `DeliveryDetailsConcept`; SEX, APGAR_1_MIN, APGAR_5_MIN and BIRTH_WEIGHT already existed there under
 * those names (Android: BABY_GENDER, APGAR_SCORE_1_MIN, APGAR_SCORE_5_MIN).
 */
export const DELIVERY_CONCEPT_KEY = deepFreeze({
  DATE_OF_DELIVERY: 'DATE_OF_DELIVERY',
  TIME_OF_DELIVERY: 'TIME_OF_DELIVERY',
  MODE_OF_DELIVERY: 'MODE_OF_DELIVERY',
  PERINEAL_TEAR: 'PERINEAL_TEAR',
  DEGREE_OF_PERINEAL_TEAR: 'DEGREE_OF_PERINEAL_TEAR',
  PLACENTA_MEMBRANE_STATUS: 'PLACENTA_MEMBRANE_STATUS',
  PLACENTA_DELIVERY_DATE: 'PLACENTA_DELIVERY_DATE',
  PLACENTA_DELIVERY_TIME: 'PLACENTA_DELIVERY_TIME',
  PLACENTA_CORD_ABNORMALITY: 'PLACENTA_CORD_ABNORMALITY',
  MEDICATIONS_AMTSL: 'MEDICATIONS_AMTSL',
  BIRTH_TYPE: 'BIRTH_TYPE',
  SEX: 'SEX',
  APGAR_1_MIN: 'APGAR_1_MIN',
  APGAR_5_MIN: 'APGAR_5_MIN',
  RESUSCITATION: 'RESUSCITATION',
  BIRTH_WEIGHT: 'BIRTH_WEIGHT',
  SKIN_CONTACT: 'SKIN_CONTACT',
  BREASTFED_FIRSTHOUR: 'BREASTFED_FIRSTHOUR',
  GESTATION: 'GESTATION',
  CONGENITAL_ANOMALY: 'CONGENITAL_ANOMALY',
} as const);

export type DeliveryConceptKey = (typeof DELIVERY_CONCEPT_KEY)[keyof typeof DELIVERY_CONCEPT_KEY];

/**
 * Stored values the rules react to or write by themselves, byte-identical to Android's English strings
 * (`arrays_ezazi.xml`, `BirthType.kt`, `DeliveryDetailsUIController.handleOtherField`).
 */
export const DELIVERY_VALUE = deepFreeze({
  YES: 'Yes',
  NO: 'No',
  OTHER: 'Other',
  NONE: 'None',
  LIVE_BIRTH: 'Live Birth',
  STILLBIRTH: 'Stillbirth',
  FRESH: 'Fresh',
  MACERATED: 'Macerated',
  // Between the main value and its free text: "Other - text", "Yes - text" (`handleOtherField`).
  DETAILS_SEPARATOR: ' - ',
  // Between multi-select items (the dialog's display text) and inside the anomaly list.
  LIST_SEPARATOR: ', ',
  // "Stillbirth-Fresh": hyphen, no spaces (`UIController` 825-844).
  STILLBIRTH_TYPE_SEPARATOR: '-',
} as const);

/** Keys inside the stored congenital-anomaly text (`handleConditionalField`): the concept name and `other_text`. */
export const DELIVERY_STORED_KEY = deepFreeze({
  CONGENITAL_ANOMALY: DELIVERY_CONCEPT_KEY.CONGENITAL_ANOMALY,
  OTHER_TEXT: 'other_text',
} as const);

/** VISIT_RISK written when the delivery is saved and the first Stage 3 card exists (`DeliveryDetailsRepository`). */
export const VISIT_RISK_AFTER_DELIVERY = '0';
