import type { RiskScoreValues } from '@ezazi/clinical-rules';

/**
 * The order of the patients on Home: the legacy's rule (VisitQueryResultBinder.java:65-84,
 * sorted in HomeActivity.java:2311). Pure: the risk text and whether the latest card is
 * empty are read in ../data, and the two risk cut-offs come from @ezazi/clinical-rules
 * through useRiskScore() (3.5 and 0.5 as the legacy, unless a client profile changes them).
 * Home only sorts by them; the labour module writes the risk.
 */

/** 4 comes first, 1 last. */
export type UrgencyLevel = 1 | 2 | 3 | 4;

/** The risk score's two list-order cut-offs (`RISK_SCORE.highAbove` and `.mediumFrom`). */
export type RiskCutOffs = Pick<RiskScoreValues, 'highAbove' | 'mediumFrom'>;

/**
 * The stored VISIT_RISK text as a number, read as the legacy reads it (Double.parseDouble,
 * and 0 when that fails): no value, a blank one, or text that is not a number all count as 0.
 */
export function riskScore(stored: string | null): number {
  const score = Number(stored ?? '');
  return Number.isNaN(score) ? 0 : score;
}

/**
 * 4 when the visit's latest card has nothing filled in yet; otherwise 3 when the risk is
 * above `highAbove`, 2 when it is `mediumFrom` or more, and 1 for the rest. A visit with no
 * card yet passes `latestCardEmpty` false.
 */
export function urgencyLevel(
  risk: number,
  latestCardEmpty: boolean,
  cutOffs: RiskCutOffs,
): UrgencyLevel {
  if (latestCardEmpty) return 4;
  if (risk > cutOffs.highAbove) return 3;
  if (risk >= cutOffs.mediumFrom) return 2;
  return 1;
}

/**
 * Highest level first. Rows with the same level keep the order they came in (newest start
 * first), as the legacy's stable sort does. Returns a new array.
 */
export function sortByUrgency<T extends { level: UrgencyLevel }>(rows: readonly T[]): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => b.row.level - a.row.level || a.index - b.index)
    .map(({ row }) => row);
}
