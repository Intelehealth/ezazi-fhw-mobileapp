import type { FIELD_ID, INFUSION_INPUT_ID, POSTPARTUM_FIELD_ID } from '../constants';

/** Every field or input that has a min/max range. */
export type RangeId =
  | typeof FIELD_ID.BASELINE_FHR
  | typeof FIELD_ID.PULSE
  | typeof FIELD_ID.SYSTOLIC_BP
  | typeof FIELD_ID.DIASTOLIC_BP
  | typeof FIELD_ID.TEMPERATURE
  | typeof FIELD_ID.CONTRACTION_DURATION
  | typeof INFUSION_INPUT_ID.STRENGTH
  | typeof INFUSION_INPUT_ID.INFUSION_RATE;

export type RangeUnit = 'bpm' | 'mmHg' | 'degF' | 'seconds' | 'iuPerL' | 'dropsPerMin';

/** When Android checks a range: on Save (blocks it), or while typing (clears the value). */
export type RangeCheckPoint = 'save' | 'typing' | 'saveAndTyping';

/** Inclusive bounds. Only `min` and `max` may differ per client (ARCHITECTURE_RULES §7a). */
export interface ValidationRange {
  readonly min: number;
  readonly max: number;
  readonly unit: RangeUnit;
  readonly checkedOn: RangeCheckPoint;
  readonly androidSource: string;
}

export type RangeTable = Readonly<Record<RangeId, ValidationRange>>;

/** What a client profile may change: min and/or max of any range, nothing else. */
export type RangeOverrides = Readonly<
  Partial<Record<RangeId, Readonly<Partial<Pick<ValidationRange, 'min' | 'max'>>>>>
>;

/** Range profiles, named after the clients they serve (`ClientConfig.id`). */
export type RangeProfileId = 'default' | 'nepal';

declare const RESOLVED_RANGES: unique symbol;

/** A table built by `resolveRangeTable` from server config: every value already checked against its outer limit. */
export type ResolvedRangeTable = RangeTable & { readonly [RESOLVED_RANGES]: true };

/** Where checks take their ranges from: a build-time profile, or a table resolved from server config. */
export type RangeSource = RangeProfileId | ResolvedRangeTable;

/** Inclusive bounds a range's min and max must stay inside. */
export interface RangeLimit {
  readonly min: number;
  readonly max: number;
}

/** A server min/max for one range, as the config sends it. Missing or null keeps the base value. */
export interface RangeOverrideInput {
  readonly min?: number | null;
  readonly max?: number | null;
  /** The unit the server meant; when it differs from the package's, the override is not used. */
  readonly unit?: string | null;
  /** The decimals the server meant; when they differ from the input box's, the override is not used. */
  readonly decimals?: number | null;
}

/** Why a server value was not used as sent. */
export type RangeIssue =
  | { readonly kind: 'unknownRange'; readonly id: string }
  | { readonly kind: 'invalidValue'; readonly id: RangeId; readonly bound: 'min' | 'max'; readonly value: number }
  | {
      readonly kind: 'clamped';
      readonly id: RangeId;
      readonly bound: 'min' | 'max';
      readonly value: number;
      readonly usedValue: number;
    }
  | { readonly kind: 'minNotBelowMax'; readonly id: RangeId; readonly min: number; readonly max: number }
  | { readonly kind: 'unitMismatch'; readonly id: RangeId; readonly sent: string; readonly expected: RangeUnit }
  | { readonly kind: 'decimalsMismatch'; readonly id: RangeId; readonly sent: number; readonly expected: number }
  /** min/max sent without the unit and decimals they are written in: not used (no unit is assumed). */
  | { readonly kind: 'unitOrDecimalsMissing'; readonly id: RangeId };

/** Keystroke limits (Android InputFilters). The same for every client. */
export type InputLimits =
  | { readonly kind: 'integer'; readonly maxDigits: 1 | 2 | 3 | 4 | 5 }
  | {
      readonly kind: 'decimal';
      readonly maxLength: number;
      readonly maxIntegerDigits: number;
      readonly maxFractionDigits: number;
    }
  | { readonly kind: 'text'; readonly maxLength: number };

export type IntegerLimits = Extract<InputLimits, { kind: 'integer' }>;
export type DecimalLimits = Extract<InputLimits, { kind: 'decimal' }>;
export type TextLimits = Extract<InputLimits, { kind: 'text' }>;

/** Every numeric field that can raise an alert. */
export type AlertThresholdId =
  | typeof FIELD_ID.BASELINE_FHR
  | typeof FIELD_ID.PULSE
  | typeof FIELD_ID.SYSTOLIC_BP
  | typeof FIELD_ID.DIASTOLIC_BP
  | typeof FIELD_ID.TEMPERATURE
  | typeof FIELD_ID.CONTRACTIONS_PER_10MIN
  | typeof FIELD_ID.CONTRACTION_DURATION;

/** Red when any set bound is crossed, using exactly the comparison Android writes. */
export interface AlertThreshold {
  readonly below?: number;
  readonly atOrBelow?: number;
  readonly above?: number;
  readonly atOrAbove?: number;
  readonly androidSource: string;
}

export type AlertThresholdTable = Readonly<Record<AlertThresholdId, AlertThreshold>>;

/** Every number entered with a stepper: the alert fields plus the two infusion numbers. */
export type StepperId =
  | AlertThresholdId
  | typeof INFUSION_INPUT_ID.STRENGTH
  | typeof INFUSION_INPUT_ID.INFUSION_RATE;

/** The comparison bounds of an alert threshold. */
export type AlertBound = 'below' | 'atOrBelow' | 'above' | 'atOrAbove';

/** What a client profile may change in an alert threshold: the numbers of the bounds it already has. */
export type AlertOverrides = Readonly<Partial<Record<AlertThresholdId, Readonly<Partial<Record<AlertBound, number>>>>>>;

/** A server alert threshold for one field, as the config sends it. Missing or null keeps the base value. */
export type AlertOverrideInput = Readonly<Partial<Record<AlertBound, number | null>>>;

declare const RESOLVED_ALERTS: unique symbol;

/** A table built by `resolveAlertTable`: every bound checked. */
export type ResolvedAlertTable = AlertThresholdTable & { readonly [RESOLVED_ALERTS]: true };

/** Where the alert code takes its thresholds from: a client profile, or a resolved table. */
export type AlertSource = RangeProfileId | ResolvedAlertTable;

/** Why a server alert value was not used as sent. */
export type AlertIssue =
  | { readonly kind: 'unknownAlert'; readonly id: string }
  | { readonly kind: 'unknownBound'; readonly id: AlertThresholdId; readonly bound: string }
  | { readonly kind: 'invalidValue'; readonly id: AlertThresholdId; readonly bound: AlertBound; readonly value: number }
  | {
      readonly kind: 'outsideInputRange';
      readonly id: AlertThresholdId;
      readonly bound: AlertBound;
      readonly value: number;
      readonly range: RangeLimit;
    }
  | { readonly kind: 'boundsCrossed'; readonly id: AlertThresholdId }
  /** A strict bound on the edge of what can be entered (`below` = min, `above` = max): it could never fire. */
  | {
      readonly kind: 'neverFires';
      readonly id: AlertThresholdId;
      readonly bound: AlertBound;
      readonly value: number;
      readonly range: RangeLimit;
    };

/** The risk score numbers. `cervixLimitHoursByCm` stays the package's (not configurable). */
export interface RiskScoreValues {
  readonly redObs: number;
  readonly cervixStalled: number;
  readonly cervixLimitHoursByCm: Readonly<Record<number, number>>;
  readonly highAbove: number;
  readonly mediumFrom: number;
}

/** The risk numbers a profile or the server may change. */
export type RiskScoreKey = 'redObs' | 'cervixStalled' | 'highAbove' | 'mediumFrom';

/** What a client profile may change in the risk score. */
export type RiskScoreOverrides = Readonly<Partial<Record<RiskScoreKey, number>>>;

/** Server risk numbers, as the config sends them. Missing or null keeps the base value. */
export type RiskScoreOverrideInput = Readonly<Partial<Record<RiskScoreKey, number | null>>>;

declare const RESOLVED_RISK: unique symbol;

/** Risk numbers built by `resolveRiskScore`: every value checked. */
export type ResolvedRiskScore = RiskScoreValues & { readonly [RESOLVED_RISK]: true };

/** Why a server risk number was not used as sent. */
export type RiskIssue =
  | { readonly kind: 'unknownRiskKey'; readonly key: string }
  | { readonly kind: 'invalidValue'; readonly key: RiskScoreKey; readonly value: number }
  | { readonly kind: 'cutOffsCrossed'; readonly mediumFrom: number; readonly highAbove: number };

/**
 * Stage 4 (postpartum; Android "stage 3") numeric fields that can be coded red
 * (`PartogramAlertEngine.getStage3AlertName`). Mother pulse, BP and temperature reuse the Stage 1/2 ids.
 */
export type PostpartumAlertThresholdId =
  | typeof POSTPARTUM_FIELD_ID.WOMAN_PULSE
  | typeof POSTPARTUM_FIELD_ID.WOMAN_SYSTOLIC_BP
  | typeof POSTPARTUM_FIELD_ID.WOMAN_DIASTOLIC_BP
  | typeof POSTPARTUM_FIELD_ID.WOMAN_TEMPERATURE
  | typeof POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE
  | typeof POSTPARTUM_FIELD_ID.WOMAN_BLOOD_LOSS
  | typeof POSTPARTUM_FIELD_ID.NEWBORN_RESPIRATORY_RATE
  | typeof POSTPARTUM_FIELD_ID.NEWBORN_SPO2
  | typeof POSTPARTUM_FIELD_ID.NEWBORN_TEMPERATURE;

/** The Stage 4 red bounds. Android-fixed: no client profile or server layer yet (README open point). */
export type PostpartumAlertThresholdTable = Readonly<Record<PostpartumAlertThresholdId, AlertThreshold>>;

/** Stage 4 fields with a save-time min/max (`ValidateStage3Fields` + `ValidationConstants`). */
export type PostpartumRangeId = PostpartumAlertThresholdId;

/** Units of the Stage 4 ranges: the Stage 1/2 units plus breaths per minute, millilitres and percent. */
export type PostpartumRangeUnit = RangeUnit | 'breathsPerMin' | 'ml' | 'percent';

/** One Stage 4 inclusive min/max, checked on Save. Android-fixed (no profile layer yet). */
export interface PostpartumValidationRange {
  readonly min: number;
  readonly max: number;
  readonly unit: PostpartumRangeUnit;
  readonly checkedOn: 'save';
  readonly androidSource: string;
}

export type PostpartumRangeTable = Readonly<Record<PostpartumRangeId, PostpartumValidationRange>>;
