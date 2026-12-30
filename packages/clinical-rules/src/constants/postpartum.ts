import { deepFreeze } from '../internal/deepFreeze';
import { FIELD_CONCEPT_KEY, FIELD_ID } from './fields';

/**
 * Stage 4 (postpartum) monitoring: the fields Android codes R/G and counts in the risk score.
 *
 * NAMING: Android calls this "stage 3" (`mStageNumber == 3`, cards `Stage3_Hour1_1` …, sections
 * "Woman Monitoring" / "Newborn Monitoring"). In the RN app Stage 3 is the Delivery Details form, so
 * this monitoring is STAGE 4; the stored card names keep Android's digit 3.
 *
 * Source: whitelabel-master `4a010a3`, `PartogramConstants.java` (`Params` 89-109,
 * `getStage3SectionMap` 495-864) and `RiskConcepts.kt` (`STAGE_3_WOMAN` 31-44, `STAGE_3_NEWBORN` 48-62).
 *
 * The woman's pulse, blood pressure, temperature and assessment are the SAME concepts Android uses in
 * Stages 1 and 2 (`Params.PULSE`, `SYSTOLIC_BP`, `DIASTOLIC_BP`, `TEMPERATURE`, and `ASSESSMENT_MOTHER`
 * = `ASSESSMENT`'s uuid), so they reuse the Stage 1/2 field ids and concept keys.
 */
export const POSTPARTUM_FIELD_ID = deepFreeze({
  // Woman Monitoring, in Android order.
  WOMAN_PULSE: FIELD_ID.PULSE,
  WOMAN_SYSTOLIC_BP: FIELD_ID.SYSTOLIC_BP,
  WOMAN_DIASTOLIC_BP: FIELD_ID.DIASTOLIC_BP,
  WOMAN_TEMPERATURE: FIELD_ID.TEMPERATURE,
  WOMAN_RESPIRATORY_RATE: 'womanRespiratoryRate',
  WOMAN_BLOOD_LOSS: 'womanBloodLoss',
  WOMAN_UTERUS_CONTRACTED: 'womanUterusContracted',
  WOMAN_URINE_PASSED: 'womanUrinePassedIn2Hours',
  WOMAN_HEMATOMA: 'womanHematoma',
  WOMAN_COMPLICATION_SIGNS: 'womanComplicationSigns',
  WOMAN_ASSESSMENT: FIELD_ID.ASSESSMENT,
  WOMAN_PLAN: 'womanPlan',
  // Newborn Monitoring, in Android order.
  NEWBORN_GRUNTING: 'newbornGrunting',
  NEWBORN_CHEST_INDRAWING: 'newbornChestIndrawing',
  NEWBORN_FAST_BREATHING: 'newbornFastBreathing',
  NEWBORN_RESPIRATORY_RATE: 'newbornRespiratoryRate',
  NEWBORN_SPO2: 'newbornSpo2',
  NEWBORN_FEET_WARM: 'newbornFeetWarm',
  NEWBORN_TEMPERATURE: 'newbornTemperature',
  NEWBORN_SKIN_CYANOSED: 'newbornSkinCyanosed',
  NEWBORN_UMBILICAL_CORD_OOZING: 'newbornUmbilicalCordOozing',
  NEWBORN_SUCKLING_FEEDING: 'newbornSucklingFeeding',
  NEWBORN_COMPLICATION_SIGNS: 'newbornComplicationSigns',
  NEWBORN_ASSESSMENT: 'newbornAssessment',
  NEWBORN_PLAN: 'newbornPlan',
} as const);

export type PostpartumFieldId = (typeof POSTPARTUM_FIELD_ID)[keyof typeof POSTPARTUM_FIELD_ID];

/** The two postpartum sections (Android "Woman Monitoring" / "Newborn Monitoring"; config `stage4.*`). */
export const POSTPARTUM_SECTION_ID = deepFreeze({
  WOMAN_MONITORING: 'womanMonitoring',
  NEWBORN_MONITORING: 'newbornMonitoring',
} as const);

export type PostpartumSectionId = (typeof POSTPARTUM_SECTION_ID)[keyof typeof POSTPARTUM_SECTION_ID];

/**
 * The app concept constant each postpartum field is stored under (mobile `core/db/constants/obs.ts`).
 * Names, never uuids. `RESPIRATORY` (5242) and the two `ONGOING_COMPLICATIONS_*` constants already
 * existed in the app under those names; the rest are Android's `Params` names.
 */
export const POSTPARTUM_FIELD_CONCEPT_KEY = deepFreeze({
  [POSTPARTUM_FIELD_ID.WOMAN_PULSE]: FIELD_CONCEPT_KEY[FIELD_ID.PULSE],
  [POSTPARTUM_FIELD_ID.WOMAN_SYSTOLIC_BP]: FIELD_CONCEPT_KEY[FIELD_ID.SYSTOLIC_BP],
  [POSTPARTUM_FIELD_ID.WOMAN_DIASTOLIC_BP]: FIELD_CONCEPT_KEY[FIELD_ID.DIASTOLIC_BP],
  [POSTPARTUM_FIELD_ID.WOMAN_TEMPERATURE]: FIELD_CONCEPT_KEY[FIELD_ID.TEMPERATURE],
  [POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE]: 'RESPIRATORY',
  [POSTPARTUM_FIELD_ID.WOMAN_BLOOD_LOSS]: 'BLOOD_LOSS_MOTHER',
  [POSTPARTUM_FIELD_ID.WOMAN_UTERUS_CONTRACTED]: 'UTERUS_CONTRACTED_MOTHER',
  [POSTPARTUM_FIELD_ID.WOMAN_URINE_PASSED]: 'URINE_PASSED_MOTHER',
  [POSTPARTUM_FIELD_ID.WOMAN_HEMATOMA]: 'HEMATOMA_MOTHER',
  [POSTPARTUM_FIELD_ID.WOMAN_COMPLICATION_SIGNS]: 'ONGOING_COMPLICATIONS_MOTHER',
  [POSTPARTUM_FIELD_ID.WOMAN_ASSESSMENT]: FIELD_CONCEPT_KEY[FIELD_ID.ASSESSMENT],
  [POSTPARTUM_FIELD_ID.WOMAN_PLAN]: 'PLAN_MOTHER',
  [POSTPARTUM_FIELD_ID.NEWBORN_GRUNTING]: 'GRUNTING_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_CHEST_INDRAWING]: 'CHEST_INDRAWING_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_FAST_BREATHING]: 'FAST_BREATHING_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_RESPIRATORY_RATE]: 'RESPIRATORY_RATE_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_SPO2]: 'SPO2_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_FEET_WARM]: 'FEET_WARM_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_TEMPERATURE]: 'TEMPERATURE_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_SKIN_CYANOSED]: 'SKIN_COLOR_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_UMBILICAL_CORD_OOZING]: 'UC_OOZING_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_SUCKLING_FEEDING]: 'SUCKING_FEEDING_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_COMPLICATION_SIGNS]: 'ONGOING_COMPLICATIONS_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_ASSESSMENT]: 'ASSESSMENT_NEWBORN',
  [POSTPARTUM_FIELD_ID.NEWBORN_PLAN]: 'PLAN_NEWBORN',
} as const satisfies Record<PostpartumFieldId, string>);

export type PostpartumConceptKey = (typeof POSTPARTUM_FIELD_CONCEPT_KEY)[PostpartumFieldId];

/**
 * Stored answers `getStage3AlertName` reacts to. Android's generic Yes/No radio stores `YES` / `NO`
 * (`PartogramQueryListingAdapter` 1486-1506); Suckling & Feeding is a dropdown storing `Y` / `N` /
 * `Not yet breastfed` (`PartogramConstants` 805-806). The engine accepts both spellings except where noted.
 */
export const POSTPARTUM_ANSWER = deepFreeze({
  Y: 'Y',
  YES: 'YES',
  N: 'N',
  NO: 'NO',
} as const);

/**
 * The ongoing-complication obs is a JSON object (`OngoingComplicationMotherAndBabyHandler.persistOngoingJson`):
 * `{"any ongoing complication":"yes","complications":"…","other value":"…"}`. Red when this key's
 * text, trimmed, equals `yes` ignoring case (`PartogramAlertEngine.isOngoingComplicationYes` 394-405).
 */
export const ONGOING_COMPLICATION_JSON = deepFreeze({
  KEY: 'any ongoing complication',
  YES: 'yes',
} as const);
