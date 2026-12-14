import {
  DELIVERY_FIELDS,
  DELIVERY_FIELD_ID as F,
  DELIVERY_SECTIONS,
  getDeliveryField,
  isDeliveryFieldVisible,
} from '@ezazi/clinical-rules';
import type { DeliveryFieldId, DeliveryInput, DeliverySectionId } from '@ezazi/clinical-rules';

import { isoDayToStored } from '@/core/utils/datetime';

/**
 * What the form holds while the nurse fills it: text for every input, a list for the two multi-selects. Empty is `''`
 * or `[]`. The two date inputs hold the picker's Gregorian `YYYY-MM-DD`; `toDeliveryInput` turns them into Android's
 * stored `dd/MM/yyyy`. Times are `HH:mm` already.
 */
export type DeliveryFormValues = Record<DeliveryFieldId, string | string[]>;

const DATE_INPUTS: readonly DeliveryFieldId[] = [F.DATE_OF_DELIVERY, F.PLACENTA_DATE];
const LIST_INPUTS: readonly DeliveryFieldId[] = [F.AMTSL, F.CONGENITAL_ANOMALY_TYPES];

export const isListInput = (id: DeliveryFieldId): boolean => LIST_INPUTS.includes(id);
export const isDateInput = (id: DeliveryFieldId): boolean => DATE_INPUTS.includes(id);

/** An empty form: every input unanswered, no default (Android has none). */
export function initialDeliveryValues(): DeliveryFormValues {
  return Object.fromEntries(DELIVERY_FIELDS.map((field) => [field.id, isListInput(field.id) ? [] : ''])) as DeliveryFormValues;
}

/** The answers as the package reads them: dates in the stored form. */
export function toDeliveryInput(values: DeliveryFormValues): DeliveryInput {
  const input: Partial<Record<DeliveryFieldId, string | string[]>> = {};
  for (const field of DELIVERY_FIELDS) {
    const value = values[field.id];
    input[field.id] = isDateInput(field.id) && typeof value === 'string' ? (isoDayToStored(value) ?? value) : value;
  }
  return input;
}

/** An input the form does not show must not keep an answer: Android hides these controls and clears the live-birth ones. */
export function withoutHiddenAnswers(values: DeliveryFormValues): DeliveryFormValues {
  const input = toDeliveryInput(values);
  let next = values;
  for (const field of DELIVERY_FIELDS) {
    if (isDeliveryFieldVisible(field.id, input)) continue;
    const empty = isListInput(field.id) ? [] : '';
    const value = values[field.id];
    const isAnswered = Array.isArray(value) ? value.length > 0 : value !== '';
    if (isAnswered) next = { ...next, [field.id]: empty };
  }
  return next;
}

/** The tabs, in order: Figma's three tabs are the package's three sections. */
export const DELIVERY_TAB_IDS: readonly DeliverySectionId[] = DELIVERY_SECTIONS.map((section) => section.id);

export const tabOfField = (id: DeliveryFieldId): DeliverySectionId => getDeliveryField(id).section;
