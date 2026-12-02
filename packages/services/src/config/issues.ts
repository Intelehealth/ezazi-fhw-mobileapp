import { isRejectingKind, type SchemaIssue } from '@ezazi/schemas';
import type { AlertIssue, MonitoringStage, RangeId, RangeIssue, RiskIssue } from '@ezazi/clinical-rules';

/**
 * Why a document, or a value in it, was not used as sent: the contract's own kinds plus the
 * clinical-range kinds this package adds. `isRejecting` tells which kinds reject the whole document.
 */
export type ConfigIssue =
  | SchemaIssue
  | { readonly kind: 'range'; readonly stage: MonitoringStage; readonly issue: RangeIssue }
  | { readonly kind: 'conflictingRange'; readonly stage: MonitoringStage; readonly id: RangeId }
  | { readonly kind: 'alert'; readonly stage: MonitoringStage; readonly issue: AlertIssue }
  | { readonly kind: 'risk'; readonly issue: RiskIssue };

/** True for issues that reject the whole document. */
export function isRejecting(issue: ConfigIssue): boolean {
  return isRejectingKind(issue.kind);
}
