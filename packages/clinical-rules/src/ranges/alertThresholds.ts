import { FIELD_ID } from '../constants';
import { ALERT_PROFILE_DATA } from './clientProfiles';
import { deepFreeze } from '../internal/deepFreeze';
import type { AlertOverrides, AlertSource, AlertThreshold, AlertThresholdId, AlertThresholdTable, RangeProfileId } from './types';

/**
 * When a number is red, with Android's exact comparisons (`PartogramAlertEngine.getAlertNameUpdated`,
 * whitelabel-master 4a010a3, unchanged since b3ddd15). The Android base: a client profile (`ALERT_PROFILES`) or server config
 * (`resolveAlertTable`) may change a bound's number, never add a bound or change a comparison.
 */
export const ALERT_THRESHOLDS: AlertThresholdTable = deepFreeze({
  [FIELD_ID.BASELINE_FHR]: { below: 110, atOrAbove: 160, androidSource: 'PartogramAlertEngine.java:236' },
  [FIELD_ID.PULSE]: { below: 60, atOrAbove: 120, androidSource: 'PartogramAlertEngine.java:291' },
  [FIELD_ID.SYSTOLIC_BP]: { below: 80, atOrAbove: 140, androidSource: 'PartogramAlertEngine.java:300' },
  [FIELD_ID.DIASTOLIC_BP]: { atOrAbove: 90, androidSource: 'PartogramAlertEngine.java:307' },
  [FIELD_ID.TEMPERATURE]: { below: 95, atOrAbove: 99.5, androidSource: 'PartogramAlertEngine.java:314' },
  [FIELD_ID.CONTRACTIONS_PER_10MIN]: { atOrBelow: 2, above: 5, androidSource: 'PartogramAlertEngine.java:358' },
  [FIELD_ID.CONTRACTION_DURATION]: { below: 20, above: 60, androidSource: 'PartogramAlertEngine.java:372' },
});

/** Per-client alert numbers (the three-layer rule): the data is in `clientProfiles.ts`. */
const PROFILES = ALERT_PROFILE_DATA;

export const ALERT_PROFILES: Readonly<Record<RangeProfileId, AlertOverrides>> = deepFreeze(PROFILES);

function applyAlertOverrides(overrides: AlertOverrides): AlertThresholdTable {
  const table = {} as Record<AlertThresholdId, AlertThreshold>;
  for (const id of Object.keys(ALERT_THRESHOLDS) as AlertThresholdId[]) {
    table[id] = deepFreeze({ ...ALERT_THRESHOLDS[id], ...overrides[id] });
  }
  return deepFreeze(table);
}

const RESOLVED_ALERT_PROFILES: Readonly<Record<RangeProfileId, AlertThresholdTable>> = deepFreeze({
  default: applyAlertOverrides(ALERT_PROFILES.default),
  nepal: applyAlertOverrides(ALERT_PROFILES.nepal),
});

/** Every alert threshold for a client profile, or the resolved table itself. Throws for an unknown profile id. */
export function getAlertThresholds(source: AlertSource): AlertThresholdTable {
  if (typeof source !== 'string') return source;
  const table = RESOLVED_ALERT_PROFILES[source];
  if (!table) throw new RangeError(`Unknown alert profile: ${String(source)}`);
  return table;
}
