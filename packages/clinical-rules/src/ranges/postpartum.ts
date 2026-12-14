import { POSTPARTUM_FIELD_ID } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import type { PostpartumAlertThresholdTable, PostpartumRangeTable } from './types';

/**
 * Stage 4 (postpartum) numbers. Android calls this monitoring "stage 3"; whitelabel-master `4a010a3`.
 * Android-fixed: unlike Stages 1 and 2 there is no client profile or server layer for these yet
 * (README, open point), so nothing may read them except through the postpartum risk map.
 */

/**
 * When a postpartum number is red, with Android's exact comparisons (`PartogramAlertEngine.getStage3AlertName`).
 * Mother respiratory rate is red above 30, as the engine codes it: decided 2026-12-14 (product owner), the
 * `RiskConcepts.kt` 133-134 display text "<10 or >80 breaths/min" is the validation range, not the alert.
 */
export const POSTPARTUM_ALERT_THRESHOLDS: PostpartumAlertThresholdTable = deepFreeze({
  [POSTPARTUM_FIELD_ID.WOMAN_PULSE]: { below: 60, atOrAbove: 120, androidSource: 'PartogramAlertEngine.java:417-421' },
  [POSTPARTUM_FIELD_ID.WOMAN_SYSTOLIC_BP]: { below: 80, atOrAbove: 140, androidSource: 'PartogramAlertEngine.java:423-427' },
  [POSTPARTUM_FIELD_ID.WOMAN_DIASTOLIC_BP]: { atOrAbove: 90, androidSource: 'PartogramAlertEngine.java:429-433' },
  [POSTPARTUM_FIELD_ID.WOMAN_TEMPERATURE]: { below: 95, atOrAbove: 99.5, androidSource: 'PartogramAlertEngine.java:435-438' },
  [POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE]: { above: 30, androidSource: 'PartogramAlertEngine.java:440-444' },
  [POSTPARTUM_FIELD_ID.WOMAN_BLOOD_LOSS]: { atOrAbove: 500, androidSource: 'PartogramAlertEngine.java:446-450' },
  [POSTPARTUM_FIELD_ID.NEWBORN_RESPIRATORY_RATE]: { above: 60, androidSource: 'PartogramAlertEngine.java:486-490' },
  [POSTPARTUM_FIELD_ID.NEWBORN_SPO2]: { below: 92, androidSource: 'PartogramAlertEngine.java:492-496' },
  [POSTPARTUM_FIELD_ID.NEWBORN_TEMPERATURE]: { below: 97.7, above: 99.5, androidSource: 'PartogramAlertEngine.java:503-507' },
});

/**
 * Stage 4 save-time min/max, inclusive (`ValidationConstants.kt`, checked by `ValidateStage3Fields.kt`).
 * Data only: the Stage 4 save checks themselves (diastolic needs systolic and must be below it, the
 * complication JSON checks, newborn checks only for a live birth) are not ported yet. Android's
 * `NEWBORN_PULSE_MIN/MAX` (30-250, `ValidationConstants.kt` 9-10) belongs to no field and is left out.
 */
export const POSTPARTUM_VALIDATION_RANGES: PostpartumRangeTable = deepFreeze({
  [POSTPARTUM_FIELD_ID.WOMAN_PULSE]: {
    min: 30,
    max: 250,
    unit: 'bpm',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:26-27, ValidateStage3Fields.kt:191-197',
  },
  [POSTPARTUM_FIELD_ID.WOMAN_SYSTOLIC_BP]: {
    min: 30,
    max: 300,
    unit: 'mmHg',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:29-30, ValidateStage3Fields.kt:201-207',
  },
  [POSTPARTUM_FIELD_ID.WOMAN_DIASTOLIC_BP]: {
    min: 20,
    max: 180,
    unit: 'mmHg',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:32-33, ValidateStage3Fields.kt:211-231',
  },
  [POSTPARTUM_FIELD_ID.WOMAN_TEMPERATURE]: {
    min: 89.6,
    max: 109.0,
    unit: 'degF',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:35-36, ValidateStage3Fields.kt:234-245',
  },
  [POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE]: {
    min: 10,
    max: 80,
    unit: 'breathsPerMin',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:38-39, ValidateStage3Fields.kt:248-252',
  },
  [POSTPARTUM_FIELD_ID.WOMAN_BLOOD_LOSS]: {
    min: 0,
    max: 3000,
    unit: 'ml',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:41-42, ValidateStage3Fields.kt:255-259',
  },
  [POSTPARTUM_FIELD_ID.NEWBORN_RESPIRATORY_RATE]: {
    min: 10,
    max: 98,
    unit: 'breathsPerMin',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:15-16, ValidateStage3Fields.kt:291-295',
  },
  [POSTPARTUM_FIELD_ID.NEWBORN_SPO2]: {
    min: 30,
    max: 100,
    unit: 'percent',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:18-19, ValidateStage3Fields.kt:298-302',
  },
  [POSTPARTUM_FIELD_ID.NEWBORN_TEMPERATURE]: {
    min: 89.6,
    max: 109.0,
    unit: 'degF',
    checkedOn: 'save',
    androidSource: 'ValidationConstants.kt:12-13, ValidateStage3Fields.kt:305-309',
  },
});
