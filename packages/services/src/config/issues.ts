import { isRejectingKind, type InvariantRule, type SchemaIssue } from '@ezazi/schemas';
import type { AlertIssue, BirthWeightBoundIssue, MonitoringStage, RangeId, RangeIssue, RiskIssue } from '@ezazi/clinical-rules';

/**
 * Why a document, or a value in it, was not used as sent: the contract's own kinds plus the
 * clinical-range kinds this package adds. `isRejecting` tells which kinds reject the whole document.
 */
export type ConfigIssue =
  | SchemaIssue
  | { readonly kind: 'range'; readonly stage: MonitoringStage; readonly issue: RangeIssue }
  | { readonly kind: 'conflictingRange'; readonly stage: MonitoringStage; readonly id: RangeId }
  | { readonly kind: 'alert'; readonly stage: MonitoringStage; readonly issue: AlertIssue }
  | { readonly kind: 'risk'; readonly issue: RiskIssue }
  | { readonly kind: 'birthWeightBound'; readonly issue: BirthWeightBoundIssue }
  /**
   * Field-level tolerance (ADR-0009): this one unit (a field, an option, a limit, a care-team slot, a list entry) was
   * wrong, so only it was put back to the app's own value (or left out when the app has none); the rest of the
   * document is used and the cache is kept. `structure` = it did not match the contract's shape; otherwise the rule it broke.
   */
  | { readonly kind: 'dropped'; readonly path: string; readonly reason: DroppedReason };

/** Why one unit of a server document was dropped. */
export type DroppedReason = 'structure' | InvariantRule;

/** True for issues that reject the whole document. */
export function isRejecting(issue: ConfigIssue): boolean {
  return isRejectingKind(issue.kind);
}
