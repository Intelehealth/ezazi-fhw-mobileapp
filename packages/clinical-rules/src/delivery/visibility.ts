import type { DeliveryFieldId } from '../constants';
import { DELIVERY_FIELDS, getDeliveryField } from './deliveryFields';
import type { DeliveryAnswer, DeliveryCondition, DeliveryFieldDefinition, DeliveryInput } from './types';

/** An answer as text (`null` when it is a list, empty or missing). */
export function answerText(answer: DeliveryAnswer): string | null {
  return typeof answer === 'string' ? answer : null;
}

/** An answer as a list: a picked list as is, a text as nothing. */
export function answerList(answer: DeliveryAnswer): readonly string[] {
  return Array.isArray(answer) ? (answer as readonly string[]) : [];
}

function conditionHolds(condition: DeliveryCondition, input: DeliveryInput): boolean {
  const answer = input[condition.field];
  if ('equals' in condition) return answerText(answer) === condition.equals;
  if ('notEquals' in condition) return answerText(answer) !== condition.notEquals;
  return answerList(answer).includes(condition.includes);
}

/**
 * Whether the form shows an input. Android hides these with visibility toggles that read the control's value
 * (`DeliveryDetailsUIController` 157-183 mode, 515-541 tear, 670-711 birth type, `WomenDeliveryDetailsActivity`
 * 560-580, 296, 592-613). A hidden input is not asked, not validated and never stored: Android could still
 * store the text of one that was shown and then hidden (see README, Stage 3 deviations).
 * The Live-Birth-only inputs are shown from the start and hidden only for a Stillbirth (U 670-702).
 * A condition is shown only while the input it depends on is shown too.
 */
export function isDeliveryFieldVisible(id: DeliveryFieldId, input: DeliveryInput): boolean {
  const field = getDeliveryField(id);
  if (!field.visibleWhen) return true;
  return isDeliveryFieldVisible(field.visibleWhen.field, input) && conditionHolds(field.visibleWhen, input);
}

/** The inputs the form shows for these answers, in Android's order. */
export function getVisibleDeliveryFields(input: DeliveryInput): readonly DeliveryFieldDefinition[] {
  return DELIVERY_FIELDS.filter((field) => isDeliveryFieldVisible(field.id, input));
}
