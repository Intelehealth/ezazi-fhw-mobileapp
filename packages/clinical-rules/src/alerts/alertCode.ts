import { ALERT_CODE } from '../constants';
import type { AlertCode, FieldId } from '../constants';
import { getField } from '../fields/cardFields';
import { equalsIgnoreCase, isPastThreshold } from '../internal/alertMatch';
import { parseJavaDouble, parseJavaInt } from '../internal/javaNumbers';
import { ALERT_THRESHOLDS, getAlertThresholds } from '../ranges/alertThresholds';
import type { AlertSource, AlertThreshold } from '../ranges/types';

const THRESHOLDS: Readonly<Partial<Record<FieldId, AlertThreshold>>> = ALERT_THRESHOLDS;

/**
 * The `obs.comment` code for one stored value, as Android's `getAlertNameUpdated` (whitelabel-master
 * 4a010a3, `PartogramAlertEngine.java` 199-391; used for Stages 1 and 2): `''` when empty,
 * `'R'` on an alert option or past a threshold, otherwise `'G'`. Unlike Android, a value that is not a
 * number is `'G'` instead of a crash (README deviations). Infusion, medicine and note rows are never coded.
 * `source` (optional) takes the thresholds from a client profile or a resolved table; without it,
 * the Android base.
 */
export function getAlertCode(fieldId: FieldId, value: string | null | undefined, source?: AlertSource): AlertCode {
  if (value === null || value === undefined || value === '') return ALERT_CODE.NONE;

  const input = getField(fieldId)?.input;
  if (input?.kind === 'select') {
    const option = input.options.find((candidate) => equalsIgnoreCase(candidate.value, value));
    return option?.alert ? ALERT_CODE.RED : ALERT_CODE.GREEN;
  }

  const thresholds: Readonly<Partial<Record<FieldId, AlertThreshold>>> = source ? getAlertThresholds(source) : THRESHOLDS;
  const threshold = thresholds[fieldId];
  if (threshold && (input?.kind === 'integer' || input?.kind === 'decimal')) {
    // Decimals are read as Java `Double.parseDouble` (trimmed, exponent, f/d suffix), as Android does.
    const number = input.kind === 'integer' ? parseJavaInt(value) : parseJavaDouble(value);
    return number !== null && isPastThreshold(number, threshold) ? ALERT_CODE.RED : ALERT_CODE.GREEN;
  }

  return ALERT_CODE.GREEN;
}
