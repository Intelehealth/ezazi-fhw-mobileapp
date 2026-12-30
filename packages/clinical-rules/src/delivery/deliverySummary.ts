import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '../constants';
import type { DeliveryFieldId } from '../constants';
import { encodeWithDetails } from '../storage/deliveryText';
import { answerText } from './visibility';
import type { DeliveryInput } from './types';

/**
 * What the delivery summary shows (Figma "Delivery recorded successfully" 1:8339 and the Timeline's
 * "DELIVERY RECORDED" card 1:8567; added 2026-12-29, Android has no summary). Plain stored values: the app turns
 * them into labels, the date into BS / AD and the time into 12-hour text.
 */
export interface DeliverySummary {
  /** Mode as Android stores it: the option, or "Other - <text>" (decided 2026-12-29). */
  readonly modeText: string | null;
  /** `dd/MM/yyyy`. */
  readonly deliveredOn: string | null;
  /** `HH:mm`. */
  readonly deliveredAt: string | null;
  /** "Live Birth" or "Stillbirth". */
  readonly birthKind: string | null;
  /** "Fresh" or "Macerated" for a Stillbirth, else null. */
  readonly stillbirthKind: string | null;
  readonly babySex: string | null;
  /** Grams, shown for both birth types when one was entered (Android stores it for both). */
  readonly birthWeightGrams: number | null;
}

const text = (input: DeliveryInput, id: DeliveryFieldId): string | null => {
  const value = answerText(input[id]);
  return value === null || value === undefined || value.trim() === '' ? null : value.trim();
};

/** The summary of a saved delivery, from `readDeliveryObs`. */
export function buildDeliverySummary(input: DeliveryInput): DeliverySummary {
  const mode = text(input, F.MODE_OF_DELIVERY);
  const birthType = text(input, F.BIRTH_TYPE);
  const weight = text(input, F.BIRTH_WEIGHT);
  const grams = weight !== null && /^\d+$/.test(weight) ? Number(weight) : null;
  return {
    modeText: mode === null ? null : encodeWithDetails(mode, text(input, F.MODE_OF_DELIVERY_OTHER)),
    deliveredOn: text(input, F.DATE_OF_DELIVERY),
    deliveredAt: text(input, F.TIME_OF_DELIVERY),
    birthKind: birthType,
    stillbirthKind: birthType === V.STILLBIRTH ? text(input, F.STILLBIRTH_TYPE) : null,
    babySex: text(input, F.SEX),
    birthWeightGrams: grams,
  };
}
