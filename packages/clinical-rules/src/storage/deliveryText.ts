import { DELIVERY_STORED_KEY, DELIVERY_VALUE } from '../constants';
import { javaTrim } from '../internal/javaTrim';

/**
 * Stored text formats of the Stage 3 form, byte-identical to Android (whitelabel-master `4a010a3`).
 * Never build these with concatenation elsewhere; use these helpers.
 */

/**
 * `DeliveryDetailsUIController.handleOtherField` (481-495): the trimmed main value; when one of its
 * comma-separated items equals a trigger (case-insensitive) and the details are not empty,
 * `"<main> - <details>"`. The details are appended to the WHOLE main value, not to the trigger item.
 */
export function encodeWithDetails(
  main: string | null | undefined,
  details: string | null | undefined,
  triggers: readonly string[] = [DELIVERY_VALUE.OTHER],
): string {
  if (main === null || main === undefined) return '';
  const value = javaTrim(main);
  const text = javaTrim(details ?? '');
  const items = value.split(',').map((item) => javaTrim(item).toLowerCase());
  const triggered = items.some((item) => triggers.some((trigger) => trigger.toLowerCase() === item));
  return triggered && text !== '' ? `${value}${DELIVERY_VALUE.DETAILS_SEPARATOR}${text}` : value;
}

/** Medications for AMTSL: the picked options joined with ", " (the dialog's display text), then `encodeWithDetails`. */
export function encodeAmtsl(selected: readonly string[], otherText: string | null | undefined): string {
  return encodeWithDetails(selected.join(DELIVERY_VALUE.LIST_SEPARATOR), otherText);
}

/** `UIController` 825-844: "Stillbirth-Fresh" / "Stillbirth-Macerated"; "Stillbirth" alone when no type was picked. */
export function encodeBirthType(birthType: string | null | undefined, stillbirthKind: string | null | undefined): string {
  if (!birthType) return '';
  return birthType === DELIVERY_VALUE.STILLBIRTH && stillbirthKind
    ? `${birthType}${DELIVERY_VALUE.STILLBIRTH_TYPE_SEPARATOR}${stillbirthKind}`
    : birthType;
}

/**
 * `WomenDeliveryDetailsActivity.handleConditionalField` (475-513), reproduced byte for byte, bugs included:
 * hand-built text, NOT valid JSON-safe (no escaping) and with the key `CONGENITAL_ANOMALY` TWICE (Yes/No, then the
 * list). Readers use org.json, where the last duplicate wins (`Stage3DataTransformer` 694). Web reads this, so
 * it stays. Unanswered gives "". "Yes" adds the list (when not empty) and `other_text` (when not empty).
 */
export function encodeCongenitalAnomaly(
  answer: string | null | undefined,
  selected: readonly string[],
  otherText: string | null | undefined,
): string {
  const yesNo = javaTrim(answer ?? '');
  if (yesNo === '') return '';

  const key = DELIVERY_STORED_KEY.CONGENITAL_ANOMALY;
  const parts = [`"${key}": "${yesNo}"`];

  if (yesNo.toLowerCase() === DELIVERY_VALUE.YES.toLowerCase()) {
    const items = selected.map((item) => javaTrim(item)).filter((item) => item !== '');
    if (items.length > 0) parts.push(`"${key}": [${items.map((item) => `"${item}"`).join(DELIVERY_VALUE.LIST_SEPARATOR)}]`);
    const other = javaTrim(otherText ?? '');
    if (other !== '') parts.push(`"${DELIVERY_STORED_KEY.OTHER_TEXT}": "${other}"`);
  }
  return `{ ${parts.join(', ')} }`;
}
