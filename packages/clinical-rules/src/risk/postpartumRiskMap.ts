import { POSTPARTUM_ANSWER, POSTPARTUM_FIELD_CONCEPT_KEY, POSTPARTUM_FIELD_ID, POSTPARTUM_SECTION_ID, RISK_GROUP, STAGE } from '../constants';
import type { PostpartumFieldId, PostpartumSectionId, RiskGroupId } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import type { PostpartumAlertThresholdId } from '../ranges/types';
import type { PostpartumRedRule, PostpartumRiskEntry, PostpartumRiskMap } from './types';

/**
 * The risk map of Stage 4 (postpartum), its own map: Android calls this monitoring "stage 3"
 * (`RiskConcepts.STAGE_3_WOMAN` / `STAGE_3_NEWBORN`, coded by `PartogramAlertEngine.getStage3AlertName` for
 * `mStageNumber` 3). Whitelabel-master `4a010a3`. Numeric bounds are `POSTPARTUM_ALERT_THRESHOLDS`
 * (`ranges/postpartum.ts`); weights are `RISK_SCORE` keys (`ranges/riskScore.ts`). The mother's pulse,
 * BP, temperature and assessment are the Stage 1/2 concepts, so the score counts each of them once.
 */

const STAGE4_ONLY = [STAGE.STAGE4] as const;

const int = (thresholdId: PostpartumAlertThresholdId): PostpartumRedRule => ({ kind: 'threshold', thresholdId, parse: 'int' });
const double = (thresholdId: PostpartumAlertThresholdId): PostpartumRedRule => ({
  kind: 'threshold',
  thresholdId,
  parse: 'double',
});
const YES_IS_RED: PostpartumRedRule = { kind: 'redAnswers', values: [POSTPARTUM_ANSWER.Y, POSTPARTUM_ANSWER.YES] };
const NO_IS_RED: PostpartumRedRule = { kind: 'redAnswers', values: [POSTPARTUM_ANSWER.N, POSTPARTUM_ANSWER.NO] };
// Suckling & Feeding: only "N" (the dropdown's stored value); "NO" is green (`PartogramAlertEngine` 509-512).
const SHORT_NO_IS_RED: PostpartumRedRule = { kind: 'redAnswers', values: [POSTPARTUM_ANSWER.N] };
const ONGOING_COMPLICATION: PostpartumRedRule = { kind: 'ongoingComplication' };
const NEVER_CODED: PostpartumRedRule = { kind: 'neverCoded' };

function entry(
  fieldId: PostpartumFieldId,
  section: PostpartumSectionId,
  redRule: PostpartumRedRule,
  androidAlertSource: string,
  androidRiskSource: string,
  group?: RiskGroupId,
): PostpartumRiskEntry {
  return {
    fieldId,
    conceptKey: POSTPARTUM_FIELD_CONCEPT_KEY[fieldId],
    section,
    stages: STAGE4_ONLY,
    redRule,
    weight: 'redObs',
    ...(group ? { group } : {}),
    androidAlertSource,
    androidRiskSource,
  };
}

const ALERT = 'PartogramAlertEngine.java:';
const RISK = 'RiskConcepts.kt:';
// Assessment and Plan have no branch in `getStage3AlertName`: `alert` stays null and the engine returns "".
const NO_BRANCH = `${ALERT}526-529 (no branch)`;
const WOMAN = POSTPARTUM_SECTION_ID.WOMAN_MONITORING;
const NEWBORN = POSTPARTUM_SECTION_ID.NEWBORN_MONITORING;
const F = POSTPARTUM_FIELD_ID;

/** Woman Monitoring, in Android's `STAGE_3_WOMAN` order (`RiskConcepts.kt` 31-44). */
export const POSTPARTUM_WOMAN_RISK_MAP: readonly PostpartumRiskEntry[] = deepFreeze([
  entry(F.WOMAN_PULSE, WOMAN, int(F.WOMAN_PULSE), `${ALERT}417-421`, `${RISK}32`),
  entry(F.WOMAN_SYSTOLIC_BP, WOMAN, int(F.WOMAN_SYSTOLIC_BP), `${ALERT}423-427`, `${RISK}33`, RISK_GROUP.BLOOD_PRESSURE),
  entry(F.WOMAN_DIASTOLIC_BP, WOMAN, int(F.WOMAN_DIASTOLIC_BP), `${ALERT}429-433`, `${RISK}34`, RISK_GROUP.BLOOD_PRESSURE),
  entry(F.WOMAN_TEMPERATURE, WOMAN, double(F.WOMAN_TEMPERATURE), `${ALERT}435-438`, `${RISK}35`),
  entry(F.WOMAN_RESPIRATORY_RATE, WOMAN, int(F.WOMAN_RESPIRATORY_RATE), `${ALERT}440-444`, `${RISK}36`),
  entry(F.WOMAN_BLOOD_LOSS, WOMAN, int(F.WOMAN_BLOOD_LOSS), `${ALERT}446-450`, `${RISK}37`),
  entry(F.WOMAN_UTERUS_CONTRACTED, WOMAN, NO_IS_RED, `${ALERT}452-455`, `${RISK}38`),
  entry(F.WOMAN_URINE_PASSED, WOMAN, NO_IS_RED, `${ALERT}457-460`, `${RISK}39`),
  entry(F.WOMAN_HEMATOMA, WOMAN, YES_IS_RED, `${ALERT}462-465`, `${RISK}40`),
  entry(F.WOMAN_COMPLICATION_SIGNS, WOMAN, ONGOING_COMPLICATION, `${ALERT}467-470, 394-405`, `${RISK}41`),
  entry(F.WOMAN_ASSESSMENT, WOMAN, NEVER_CODED, NO_BRANCH, `${RISK}42`),
  entry(F.WOMAN_PLAN, WOMAN, NEVER_CODED, NO_BRANCH, `${RISK}43`),
]);

/** Newborn Monitoring, in Android's `STAGE_3_NEWBORN` order (`RiskConcepts.kt` 48-62). */
export const POSTPARTUM_NEWBORN_RISK_MAP: readonly PostpartumRiskEntry[] = deepFreeze([
  entry(F.NEWBORN_GRUNTING, NEWBORN, YES_IS_RED, `${ALERT}477-484`, `${RISK}49`),
  entry(F.NEWBORN_CHEST_INDRAWING, NEWBORN, YES_IS_RED, `${ALERT}477-484`, `${RISK}50`),
  entry(F.NEWBORN_FAST_BREATHING, NEWBORN, YES_IS_RED, `${ALERT}477-484`, `${RISK}51`),
  entry(F.NEWBORN_RESPIRATORY_RATE, NEWBORN, int(F.NEWBORN_RESPIRATORY_RATE), `${ALERT}486-490`, `${RISK}52`),
  entry(F.NEWBORN_SPO2, NEWBORN, int(F.NEWBORN_SPO2), `${ALERT}492-496`, `${RISK}53`),
  entry(F.NEWBORN_FEET_WARM, NEWBORN, NO_IS_RED, `${ALERT}498-501`, `${RISK}54`),
  entry(F.NEWBORN_TEMPERATURE, NEWBORN, double(F.NEWBORN_TEMPERATURE), `${ALERT}503-507`, `${RISK}55`),
  entry(F.NEWBORN_SKIN_CYANOSED, NEWBORN, YES_IS_RED, `${ALERT}477-484`, `${RISK}56`),
  entry(F.NEWBORN_UMBILICAL_CORD_OOZING, NEWBORN, YES_IS_RED, `${ALERT}477-484`, `${RISK}57`),
  entry(F.NEWBORN_SUCKLING_FEEDING, NEWBORN, SHORT_NO_IS_RED, `${ALERT}509-512`, `${RISK}58`),
  entry(F.NEWBORN_COMPLICATION_SIGNS, NEWBORN, ONGOING_COMPLICATION, `${ALERT}514-517, 394-405`, `${RISK}59`),
  entry(F.NEWBORN_ASSESSMENT, NEWBORN, NEVER_CODED, NO_BRANCH, `${RISK}60`),
  entry(F.NEWBORN_PLAN, NEWBORN, NEVER_CODED, NO_BRANCH, `${RISK}61`),
]);

/** The Stage 4 map: woman and newborn sections kept apart. */
export const POSTPARTUM_RISK_MAP: PostpartumRiskMap = deepFreeze({
  [WOMAN]: POSTPARTUM_WOMAN_RISK_MAP,
  [NEWBORN]: POSTPARTUM_NEWBORN_RISK_MAP,
});
