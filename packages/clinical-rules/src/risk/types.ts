import type { MonitoringStage } from '../cards/types';
import type {
  ConceptKey,
  FieldId,
  PostpartumConceptKey,
  PostpartumFieldId,
  PostpartumSectionId,
  RiskGroupId,
  SectionId,
  STAGE,
} from '../constants';
import type { AlertThresholdId, PostpartumAlertThresholdId, RiskScoreKey } from '../ranges/types';

/** A field the risk score can count: a Stage 1/2 field or a Stage 4 (postpartum) field. */
export type RiskFieldId = FieldId | PostpartumFieldId;

/** Which risk number a red value of this field adds: a key of `RISK_SCORE` (today every field adds `redObs` = 1). */
export type RiskWeightKey = Extract<RiskScoreKey, 'redObs'>;

/**
 * When a Stage 1/2 value is red. `redOptions`: the field's options marked `alert` in `STAGE1_AND_2_FIELDS`
 * (option values live with their field). `threshold`: the field's `ALERT_THRESHOLDS` entry, read as the
 * field's input kind (integer: `Integer.parseInt`; decimal: `Double.parseDouble`).
 */
export type LabourRedRule =
  | { readonly kind: 'redOptions' }
  | { readonly kind: 'threshold'; readonly thresholdId: AlertThresholdId };

/** One row of the Stage 1 + Stage 2 risk map (one map for both stages, as Android). */
export interface LabourRiskEntry {
  readonly fieldId: FieldId;
  readonly conceptKey: ConceptKey;
  readonly section: SectionId;
  readonly stages: readonly MonitoringStage[];
  readonly redRule: LabourRedRule;
  readonly weight: RiskWeightKey;
  /** Fields in one group count once together, with the group's highest weight (BP pair). */
  readonly group?: RiskGroupId;
  /** Where Android codes the value (`PartogramAlertEngine.getAlertNameUpdated`). */
  readonly androidAlertSource: string;
  /** Where Android counts it (`RiskConcepts.kt`). */
  readonly androidRiskSource: string;
}

/**
 * When a Stage 4 value is red (`getStage3AlertName`). `threshold`: a `POSTPARTUM_ALERT_THRESHOLDS` entry,
 * parsed as Java `int` or `double` (unparsable: no code). `redAnswers`: these stored values, ignoring case.
 * `ongoingComplication`: the JSON's `any ongoing complication` is `yes`. `neverCoded`: Android has no branch
 * for the field, so it is never coded (`''`) and never adds to the score.
 */
export type PostpartumRedRule =
  | { readonly kind: 'threshold'; readonly thresholdId: PostpartumAlertThresholdId; readonly parse: 'int' | 'double' }
  | { readonly kind: 'redAnswers'; readonly values: readonly string[] }
  | { readonly kind: 'ongoingComplication' }
  | { readonly kind: 'neverCoded' };

/** One row of the Stage 4 (postpartum) risk map. */
export interface PostpartumRiskEntry {
  readonly fieldId: PostpartumFieldId;
  readonly conceptKey: PostpartumConceptKey;
  readonly section: PostpartumSectionId;
  readonly stages: readonly (typeof STAGE.STAGE4)[];
  readonly redRule: PostpartumRedRule;
  readonly weight: RiskWeightKey;
  readonly group?: RiskGroupId;
  /** Where Android codes the value (`PartogramAlertEngine.getStage3AlertName`). */
  readonly androidAlertSource: string;
  /** Where Android counts it (`RiskConcepts.kt`). */
  readonly androidRiskSource: string;
}

export type RiskMapEntry = LabourRiskEntry | PostpartumRiskEntry;

/** The Stage 4 map, its two sections (Woman Monitoring, Newborn Monitoring) kept apart. */
export type PostpartumRiskMap = Readonly<Record<PostpartumSectionId, readonly PostpartumRiskEntry[]>>;
