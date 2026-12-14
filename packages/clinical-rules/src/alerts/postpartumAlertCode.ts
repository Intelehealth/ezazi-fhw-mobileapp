import { ALERT_CODE, ONGOING_COMPLICATION_JSON, STAGE } from '../constants';
import type { AlertCode, PostpartumFieldId } from '../constants';
import { equalsIgnoreCase, isPastThreshold } from '../internal/alertMatch';
import { parseJavaDouble, parseJavaInt32 } from '../internal/javaNumbers';
import { javaTrim } from '../internal/javaTrim';
import { POSTPARTUM_ALERT_THRESHOLDS } from '../ranges/postpartum';
import { getRiskMap } from '../risk/riskMaps';
import type { PostpartumRiskEntry } from '../risk/types';

const ENTRIES = getRiskMap(STAGE.STAGE4) as readonly PostpartumRiskEntry[];

/**
 * Android `isOngoingComplicationYes` (`PartogramAlertEngine` 394-405): a JSON object whose
 * `any ongoing complication` text, trimmed, equals `yes` ignoring case. Anything else, including text that is
 * not a JSON object, is not "yes" (Android catches the JSONException). Strict JSON here (README deviation).
 */
function isOngoingComplicationYes(value: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return false;
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  const answer = (parsed as Record<string, unknown>)[ONGOING_COMPLICATION_JSON.KEY];
  // `optString` turns a number or boolean into its text, which is never "yes"; only a string can match.
  return typeof answer === 'string' && equalsIgnoreCase(javaTrim(answer), ONGOING_COMPLICATION_JSON.YES);
}

/**
 * The `obs.comment` code for one Stage 4 (postpartum; Android "stage 3") stored value, exactly as Android's
 * `PartogramAlertEngine.getStage3AlertName` (whitelabel-master 4a010a3, 406-532):
 * - `''` when the value is empty, when a number does not parse as Java does (`Integer.parseInt`,
 *   `Double.parseDouble`: Android catches the exception and returns `''`, not `'G'`), and for fields Android
 *   never codes (Assessment, Plan);
 * - `'R'` past a `POSTPARTUM_ALERT_THRESHOLDS` bound, on a red answer (ignoring case), or an ongoing
 *   complication answered yes;
 * - `'G'` otherwise.
 * The thresholds are Android's for every client (no profile or server layer yet; README open point).
 */
export function getPostpartumAlertCode(fieldId: PostpartumFieldId, value: string | null | undefined): AlertCode {
  if (value === null || value === undefined || value === '') return ALERT_CODE.NONE;
  const entry = ENTRIES.find((candidate) => candidate.fieldId === fieldId);
  if (!entry) return ALERT_CODE.NONE;

  const rule = entry.redRule;
  switch (rule.kind) {
    case 'threshold': {
      const number = rule.parse === 'int' ? parseJavaInt32(value) : parseJavaDouble(value);
      if (number === null) return ALERT_CODE.NONE;
      return isPastThreshold(number, POSTPARTUM_ALERT_THRESHOLDS[rule.thresholdId]) ? ALERT_CODE.RED : ALERT_CODE.GREEN;
    }
    case 'redAnswers':
      return rule.values.some((red) => equalsIgnoreCase(value, red)) ? ALERT_CODE.RED : ALERT_CODE.GREEN;
    case 'ongoingComplication':
      return isOngoingComplicationYes(value) ? ALERT_CODE.RED : ALERT_CODE.GREEN;
    case 'neverCoded':
      return ALERT_CODE.NONE;
    default: {
      const unknown: never = rule;
      throw new RangeError(`Unknown red rule: ${JSON.stringify(unknown)}`);
    }
  }
}
