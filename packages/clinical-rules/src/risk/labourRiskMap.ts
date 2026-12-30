import { FIELD_CONCEPT_KEY, FIELD_ID, RISK_GROUP, SECTION_ID, STAGE } from '../constants';
import type { FieldId, RiskGroupId, SectionId } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import type { AlertThresholdId } from '../ranges/types';
import type { LabourRedRule, LabourRiskEntry } from './types';

/**
 * The risk map of Stages 1 AND 2: one map for both, as Android (`RiskConcepts.STAGE_1_2_CONCEPTS`, coded by
 * `PartogramAlertEngine.getAlertNameUpdated` for `mStageNumber` 1 or 2). Whitelabel-master `4a010a3`.
 * Red options are the `alert` options of `STAGE1_AND_2_FIELDS`; numeric bounds are `ALERT_THRESHOLDS`
 * (`ranges/alertThresholds.ts`); weights are `RISK_SCORE` keys (`ranges/riskScore.ts`).
 * Deviation (README): Amniotic Fluid is coded red for M+++ / B; Android's name check never matches.
 */

const BOTH_STAGES = [STAGE.STAGE1, STAGE.STAGE2] as const;
const RED_OPTIONS: LabourRedRule = { kind: 'redOptions' };
const threshold = (thresholdId: AlertThresholdId): LabourRedRule => ({
  kind: 'threshold',
  thresholdId,
});

function entry(
  fieldId: FieldId,
  section: SectionId,
  redRule: LabourRedRule,
  androidAlertSource: string,
  androidRiskSource: string,
  group?: RiskGroupId,
): LabourRiskEntry {
  return {
    fieldId,
    conceptKey: FIELD_CONCEPT_KEY[fieldId],
    section,
    stages: BOTH_STAGES,
    redRule,
    weight: 'redObs',
    ...(group ? { group } : {}),
    androidAlertSource,
    androidRiskSource,
  };
}

const ALERT = 'PartogramAlertEngine.java:';
const RISK = 'RiskConcepts.kt:';

/** In Android's `STAGE_1_2_CONCEPTS` order (`RiskConcepts.kt` 8-27). */
export const LABOUR_RISK_MAP: readonly LabourRiskEntry[] = deepFreeze([
  entry(FIELD_ID.COMPANION, SECTION_ID.SUPPORTIVE_CARE, RED_OPTIONS, `${ALERT}206-212`, `${RISK}9`),
  entry(FIELD_ID.PAIN_RELIEF, SECTION_ID.SUPPORTIVE_CARE, RED_OPTIONS, `${ALERT}213-219`, `${RISK}10`),
  entry(FIELD_ID.ORAL_FLUID, SECTION_ID.SUPPORTIVE_CARE, RED_OPTIONS, `${ALERT}220-226`, `${RISK}11`),
  entry(FIELD_ID.POSTURE, SECTION_ID.SUPPORTIVE_CARE, RED_OPTIONS, `${ALERT}227-233`, `${RISK}12`),
  entry(FIELD_ID.BASELINE_FHR, SECTION_ID.BABY, threshold(FIELD_ID.BASELINE_FHR), `${ALERT}236-244`, `${RISK}13`),
  entry(FIELD_ID.FHR_DECELERATION, SECTION_ID.BABY, RED_OPTIONS, `${ALERT}245-252`, `${RISK}14`),
  entry(FIELD_ID.AMNIOTIC_FLUID, SECTION_ID.BABY, RED_OPTIONS, `${ALERT}253-262`, `${RISK}15`),
  entry(FIELD_ID.FETAL_POSITION, SECTION_ID.BABY, RED_OPTIONS, `${ALERT}263-272`, `${RISK}16`),
  entry(FIELD_ID.CAPUT, SECTION_ID.BABY, RED_OPTIONS, `${ALERT}273-280`, `${RISK}17`),
  entry(FIELD_ID.MOULDING, SECTION_ID.BABY, RED_OPTIONS, `${ALERT}281-289`, `${RISK}18`),
  entry(FIELD_ID.PULSE, SECTION_ID.WOMAN, threshold(FIELD_ID.PULSE), `${ALERT}291-299`, `${RISK}19`),
  entry(
    FIELD_ID.SYSTOLIC_BP,
    SECTION_ID.WOMAN,
    threshold(FIELD_ID.SYSTOLIC_BP),
    `${ALERT}300-306`,
    `${RISK}20`,
    RISK_GROUP.BLOOD_PRESSURE,
  ),
  entry(
    FIELD_ID.DIASTOLIC_BP,
    SECTION_ID.WOMAN,
    threshold(FIELD_ID.DIASTOLIC_BP),
    `${ALERT}307-313`,
    `${RISK}21`,
    RISK_GROUP.BLOOD_PRESSURE,
  ),
  entry(FIELD_ID.TEMPERATURE, SECTION_ID.WOMAN, threshold(FIELD_ID.TEMPERATURE), `${ALERT}314-323`, `${RISK}22`),
  entry(FIELD_ID.URINE_PROTEIN, SECTION_ID.WOMAN, RED_OPTIONS, `${ALERT}324-340`, `${RISK}23`),
  entry(FIELD_ID.URINE_ACETONE, SECTION_ID.WOMAN, RED_OPTIONS, `${ALERT}341-356`, `${RISK}24`),
  entry(
    FIELD_ID.CONTRACTIONS_PER_10MIN,
    SECTION_ID.LABOUR_PROGRESS,
    threshold(FIELD_ID.CONTRACTIONS_PER_10MIN),
    `${ALERT}358-371`,
    `${RISK}25`,
  ),
  entry(
    FIELD_ID.CONTRACTION_DURATION,
    SECTION_ID.LABOUR_PROGRESS,
    threshold(FIELD_ID.CONTRACTION_DURATION),
    `${ALERT}372-381`,
    `${RISK}26`,
  ),
]);
