import { ALERT_CODE } from '../constants';
import type { FieldId, RiskGroupId } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import { parseJavaInt } from '../internal/javaNumbers';
import { kotlinTrim } from '../internal/kotlinTrim';
import { RISK_SCORE } from '../ranges/riskScore';
import type { RiskScoreValues } from '../ranges/types';
import { LABOUR_RISK_MAP } from '../risk/labourRiskMap';
import { ALL_RISK_MAP } from '../risk/riskMaps';
import type { RiskFieldId, RiskMapEntry } from '../risk/types';

/** The Stage 1 / 2 fields that count towards the risk score (Android `RiskConcepts.STAGE_1_2_CONCEPTS`): the Stage 1/2 risk map's fields. */
export const RISK_FIELD_IDS: readonly FieldId[] = deepFreeze(LABOUR_RISK_MAP.map((entry) => entry.fieldId));

/**
 * The newest obs of one risk field across the visit, as the app's latest-per-concept read returns it.
 * `fieldId` may be a Stage 1/2 field or a Stage 4 (postpartum) field (`ALL_RISK_FIELD_IDS`).
 */
export interface RiskObs {
  readonly fieldId: RiskFieldId;
  readonly comment: string | null;
}

/** One stored Cervix value and its card's time (epoch ms). */
export interface CervixReading {
  readonly value: string;
  readonly at: number;
}

const MS_PER_HOUR = 3_600_000;

const ENTRY_BY_FIELD = new Map<RiskFieldId, RiskMapEntry>(ALL_RISK_MAP.map((entry) => [entry.fieldId, entry]));

// Android `AlertScoreCalculator.calculateUpdated` 26-36: `comment.trim().uppercase()` (Kotlin trim) == "R".
const isRed = (comment: string | null): boolean => kotlinTrim(comment ?? '').toUpperCase() === ALERT_CODE.RED;

// Android `CervixHistoryResolver` + `CervixPlotEvaluator`: +2 once the latest value has lasted its limit.
function cervixScore(readings: readonly CervixReading[], now: number, score: RiskScoreValues): number {
  if (readings.length === 0) return 0;
  const sorted = [...readings].sort((a, b) => a.at - b.at);
  const latest = sorted[sorted.length - 1];
  const centimetres = parseJavaInt(latest.value);
  if (centimetres === null) return 0;

  let start = latest.at;
  for (let i = sorted.length - 2; i >= 0 && sorted[i].value === latest.value; i -= 1) start = sorted[i].at;

  const limitHours = score.cervixLimitHoursByCm[centimetres];
  if (limitHours === undefined) return 0;
  return (now - start) / MS_PER_HOUR >= limitHours ? score.cervixStalled : 0;
}

/**
 * The visit risk score, as Android's `VisitAlertProcessor` (whitelabel-master 4a010a3, 24-60) over
 * `RiskConcepts.ALL_RISK_CONCEPTS`: every field of the Stage 1/2 map and the Stage 4 map (`ALL_RISK_MAP`).
 * A red obs adds its map entry's weight (`RISK_SCORE.redObs` = 1); a group (Systolic + Diastolic BP) adds
 * its highest weight once; until Stage 4 (Android "Stage3") starts, plus the cervix score.
 * `latest` holds one obs per concept, the newest of Android's stage-scoped read (README); a field given
 * twice counts once (its first entry), as Android keeps one row per concept. Fields not in the maps are ignored.
 * `score` (optional) is a client profile's or a resolved set of numbers; without it, the Android base.
 */
export function computeVisitRisk(
  latest: readonly RiskObs[],
  cervixReadings: readonly CervixReading[],
  stage3Started: boolean,
  now: number,
  score: RiskScoreValues = RISK_SCORE,
): number {
  const seen = new Set<RiskFieldId>();
  const groups = new Map<RiskGroupId, number>();
  let total = 0;
  for (const obs of latest) {
    const entry = ENTRY_BY_FIELD.get(obs.fieldId);
    if (!entry || seen.has(obs.fieldId)) continue;
    seen.add(obs.fieldId);
    const points = isRed(obs.comment) ? score[entry.weight] : 0;
    if (entry.group === undefined) total += points;
    else groups.set(entry.group, Math.max(groups.get(entry.group) ?? points, points));
  }
  for (const points of groups.values()) total += points;
  return stage3Started ? total : total + cervixScore(cervixReadings, now, score);
}

/** The `VISIT_RISK` attribute text, as Java `String.valueOf(double)`: `3.0`, `2.5`. */
export function formatVisitRisk(score: number): string {
  return Number.isInteger(score) ? `${score}.0` : String(score);
}
