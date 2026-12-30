import { deepFreeze } from '../internal/deepFreeze';

/**
 * Risk-score groups: fields whose red values count once together (the highest weight in the group).
 * Android `VisitAlertProcessor` 33-51: Systolic and Diastolic BP together score at most 1.
 */
export const RISK_GROUP = deepFreeze({
  BLOOD_PRESSURE: 'bloodPressure',
} as const);

export type RiskGroupId = (typeof RISK_GROUP)[keyof typeof RISK_GROUP];
