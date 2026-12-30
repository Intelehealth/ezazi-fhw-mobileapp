import {
  ALERT_THRESHOLDS,
  BASE_RANGES,
  STAGE,
  fractionDigitsOf,
  getAlertThresholds,
  getRiskScore,
  getValidationRanges,
  resolveAlertTable,
  resolveRangeTable,
  resolveRiskScore,
} from '@ezazi/clinical-rules';
import type {
  AlertBound,
  AlertOverrideInput,
  AlertThresholdId,
  MonitoringStage,
  RangeId,
  RangeOverrideInput,
  RangeProfileId,
  ResolvedAlertTable,
  ResolvedRangeTable,
  ResolvedRiskScore,
  RiskScoreKey,
  RiskScoreOverrideInput,
} from '@ezazi/clinical-rules';
import type { FieldValidation, PublishedConfig } from '@ezazi/schemas';
import type { ConfigIssue } from './issues';

export const MONITORING_STAGES: readonly MonitoringStage[] = [STAGE.STAGE1, STAGE.STAGE2];

/** True when `@ezazi/clinical-rules` owns a range for this field or input key. */
export function hasPackageRange(key: string): key is RangeId {
  return Object.prototype.hasOwnProperty.call(BASE_RANGES, key);
}

/** True when `@ezazi/clinical-rules` owns an alert threshold for this field key. */
export function hasPackageAlert(key: string): key is AlertThresholdId {
  return Object.prototype.hasOwnProperty.call(ALERT_THRESHOLDS, key);
}

/** The clinical numbers a config runs on: the three layers resolved per monitoring stage. */
export interface ClinicalTables {
  readonly ranges: Readonly<Record<MonitoringStage, ResolvedRangeTable>>;
  readonly alerts: Readonly<Record<MonitoringStage, ResolvedAlertTable>>;
  readonly riskScore: ResolvedRiskScore;
}

const ALERT_BOUNDS: readonly AlertBound[] = ['below', 'atOrBelow', 'above', 'atOrAbove'];
const RISK_KEYS: readonly RiskScoreKey[] = ['redObs', 'cervixStalled', 'highAbove', 'mediumFrom'];

interface Sent<T> {
  readonly path: string;
  readonly value: T;
}

/** A server range that differs from what the code layers already use; null when it changes nothing. */
function rangeChange(id: RangeId, validation: FieldValidation, profile: RangeProfileId): RangeOverrideInput | null {
  const current = getValidationRanges(profile)[id];
  const override: RangeOverrideInput = {
    min: validation.min,
    max: validation.max,
    unit: validation.unit,
    decimals: validation.decimals,
  };
  const same =
    (override.min === undefined || override.min === null || override.min === current.min) &&
    (override.max === undefined || override.max === null || override.max === current.max) &&
    (override.unit === undefined || override.unit === current.unit) &&
    (override.decimals === undefined || override.decimals === fractionDigitsOf(id));
  return same ? null : override;
}

/** The range one place asks for: what it sends, and the code layers' value for what it leaves out. */
function askedRange(id: RangeId, validation: FieldValidation, profile: RangeProfileId): RangeOverrideInput {
  const current = getValidationRanges(profile)[id];
  return {
    min: validation.min ?? current.min,
    max: validation.max ?? current.max,
    unit: validation.unit ?? current.unit,
    decimals: validation.decimals ?? fractionDigitsOf(id),
  };
}

function sameRange(a: RangeOverrideInput, b: RangeOverrideInput): boolean {
  return a.min === b.min && a.max === b.max && a.unit === b.unit && a.decimals === b.decimals;
}

const sendsNumbers = (validation: FieldValidation): boolean =>
  (validation.min !== undefined && validation.min !== null) || (validation.max !== undefined && validation.max !== null);

/**
 * Every range a stage screen sends that changes something. One range can be sent from two places
 * (`infusionRate` under oxytocin and IV fluids): when the places differ, in any order and even when
 * one of them equals the code, the range is dropped (`conflictingRange`) and the code layers stay.
 */
function collectRanges(
  document: PublishedConfig,
  stage: MonitoringStage,
  profile: RangeProfileId,
  issues: ConfigIssue[],
): Map<RangeId, Sent<RangeOverrideInput>> {
  const found = new Map<RangeId, Sent<RangeOverrideInput>>();
  const sent = new Map<RangeId, RangeOverrideInput>();
  const conflicting = new Set<RangeId>();
  const add = (key: string, validation: FieldValidation | undefined, path: string) => {
    // A place that sends no min/max asks for nothing (the fallback carries none of these numbers).
    if (!validation || !hasPackageRange(key) || !sendsNumbers(validation)) return;
    const asked = askedRange(key, validation, profile);
    const before = sent.get(key);
    if (before && !sameRange(before, asked)) conflicting.add(key);
    sent.set(key, asked);
    const change = rangeChange(key, validation, profile);
    if (change) found.set(key, { path, value: change });
  };
  for (const field of document.screens[stage].fields) {
    add(field.key, field.validation, `${stage}.${field.key}`);
    for (const input of field.inputs ?? []) add(input.key, input.validation, `${stage}.${field.key}.${input.key}`);
  }
  for (const id of conflicting) {
    issues.push({ kind: 'conflictingRange', stage, id });
    found.delete(id);
  }
  return found;
}

/**
 * The document's alert (a normal range: `min` / `max`, each with its inclusive flag) as the four bounds
 * `@ezazi/clinical-rules` keeps. A value below the range alerts: `below` when `min` itself is normal (the default),
 * `atOrBelow` when it is not. A value above it alerts: `atOrAbove` when `max` itself alerts (the default), `above`
 * when it is normal.
 */
export function alertBounds(alert: NonNullable<PublishedConfig['screens']['stage1']['fields'][number]['alert']>): Partial<Record<AlertBound, number>> {
  const bounds: Partial<Record<AlertBound, number>> = {};
  if (alert.min !== undefined) bounds[alert.minInclusive === false ? 'atOrBelow' : 'below'] = alert.min;
  if (alert.max !== undefined) bounds[alert.maxInclusive === true ? 'above' : 'atOrAbove'] = alert.max;
  return bounds;
}

/** Every alert threshold a stage screen sends that differs from the code layers. */
function collectAlerts(document: PublishedConfig, stage: MonitoringStage, profile: RangeProfileId): Map<AlertThresholdId, Sent<AlertOverrideInput>> {
  const current = getAlertThresholds(profile);
  const found = new Map<AlertThresholdId, Sent<AlertOverrideInput>>();
  for (const field of document.screens[stage].fields) {
    if (!field.alert || !hasPackageAlert(field.key)) continue;
    const sent = alertBounds(field.alert);
    const threshold = current[field.key] as Partial<Record<AlertBound, number>>;
    const differs = ALERT_BOUNDS.some((bound) => sent[bound] !== undefined && sent[bound] !== threshold[bound]);
    if (differs) found.set(field.key, { path: `${stage}.${field.key}`, value: sent });
  }
  return found;
}

/** The server's risk numbers when any differs from the code layers. */
function collectRisk(document: PublishedConfig, profile: RangeProfileId): RiskScoreOverrideInput | null {
  const sent = document.riskScore;
  if (!sent) return null;
  const current = getRiskScore(profile);
  const differs = RISK_KEYS.some((key) => sent[key] !== undefined && sent[key] !== null && sent[key] !== current[key]);
  return differs ? sent : null;
}

/**
 * The three-layer rule for clinical numbers: a value the server sends that differs from the code
 * layers (client profile, then Android base) is applied through the clinical-rules resolvers and
 * their guardrails, but only when `apply` is true (clinical sign-off). Until then each such value is
 * reported `notApplied` (`awaitingClinicalSignOff`) and the code layers are used.
 */
export function resolveClinicalTables(
  document: PublishedConfig,
  profile: RangeProfileId,
  apply: boolean,
  issues: ConfigIssue[],
): ClinicalTables {
  const ranges = {} as Record<MonitoringStage, ResolvedRangeTable>;
  const alerts = {} as Record<MonitoringStage, ResolvedAlertTable>;
  const notApplied = (path: string) => issues.push({ kind: 'notApplied', path, reason: 'awaitingClinicalSignOff' });

  for (const stage of MONITORING_STAGES) {
    const sentRanges = collectRanges(document, stage, profile, issues);
    const sentAlerts = collectAlerts(document, stage, profile);
    if (!apply) {
      for (const { path } of [...sentRanges.values(), ...sentAlerts.values()]) notApplied(path);
      sentRanges.clear();
      sentAlerts.clear();
    }
    const rangeResult = resolveRangeTable(profile, Object.fromEntries([...sentRanges].map(([id, sent]) => [id, sent.value])));
    for (const issue of rangeResult.issues) issues.push({ kind: 'range', stage, issue });
    ranges[stage] = rangeResult.table;

    const alertResult = resolveAlertTable(
      profile,
      Object.fromEntries([...sentAlerts].map(([id, sent]) => [id, sent.value])),
      rangeResult.table,
    );
    for (const issue of alertResult.issues) issues.push({ kind: 'alert', stage, issue });
    alerts[stage] = alertResult.table;
  }

  let sentRisk = collectRisk(document, profile);
  if (sentRisk && !apply) {
    notApplied('riskScore');
    sentRisk = null;
  }
  const riskResult = resolveRiskScore(profile, sentRisk);
  for (const issue of riskResult.issues) issues.push({ kind: 'risk', issue });

  return { ranges, alerts, riskScore: riskResult.score };
}
