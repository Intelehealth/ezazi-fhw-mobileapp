import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V, deliveryValidationMessageKey } from '../constants';
import type { DeliveryFieldId } from '../constants';
import { javaTrim } from '../internal/javaTrim';
import type { BirthWeightBounds } from '../ranges/birthWeightBounds';
import { DELIVERY_INPUT_LIMITS, DELIVERY_LIMITS } from '../ranges/deliveryLimits';
import { parseWallMinutes, wallMinutesOfNow } from '../time/wallClock';
import { assertEpochMs } from '../time/utcTimestamp';
import { getDeliveryField } from './deliveryFields';
import type { DeliveryInput } from './types';
import { answerText, isDeliveryFieldVisible } from './visibility';

/**
 * Why a Stage 3 input is rejected. `mandatory`: empty. `future`: not strictly before the current minute (delivery;
 * the placenta may equal it). `beforeActiveLabour`: not strictly after the active-labour time. `notAfterDelivery`:
 * the placenta is not after the delivery. `tooLate`: the placenta is more than 60 minutes after it.
 * `outOfRange`: an APGAR score outside 0..10, or a birth weight outside the admin's bounds (`error.bounds`).
 * `exclusiveOption`: AMTSL "None" together with another medication (Android's picker never lets that happen:
 * `GenericMultiChoiceAdapter` 52-66; the check only guards a form that bypasses the picker).
 */
export type DeliveryValidationReason =
  | 'mandatory'
  | 'future'
  | 'beforeActiveLabour'
  | 'notAfterDelivery'
  | 'tooLate'
  | 'outOfRange'
  | 'exclusiveOption';

export interface DeliveryValidationError {
  readonly id: DeliveryFieldId;
  readonly reason: DeliveryValidationReason;
  readonly messageKey: string;
  /** Birth weight `outOfRange` only: the admin's grams limits, for the message text. */
  readonly bounds?: BirthWeightBounds;
}

/** Non-blocking: the third stage ran longer than the warn limit (Android's "Prolonged third stage" toast). */
export interface DeliveryWarning {
  readonly kind: 'prolongedThirdStage';
  readonly minutes: number;
}

export interface DeliveryContext {
  /** The visit's ACTIVE_LABOR_DIAGNOSED value as stored: `"dd/MM/yyyy <time>"`. Null/unreadable: that check is skipped. */
  readonly activeLabourDiagnosed: string | null;
  /** The device's offset from UTC in minutes at `now` (e.g. 345 for Nepal): Android compares in the device zone. */
  readonly utcOffsetMinutes: number;
  /**
   * The birth weight limits an admin sent, already through `resolveBirthWeightBounds` (the app reads them from the
   * published config; the package never reads config). Absent or empty: no range, as in Android. NEW rule, not
   * Android: applied when a weight is entered for a Live Birth only (decided 2026-12-09: a configured minimum must never
   * block recording a small stillbirth).
   */
  readonly birthWeightBounds?: BirthWeightBounds;
}

export interface DeliveryValidation {
  /** In Android's order; the first one is the one Android shows (it stops there). Empty: valid. */
  readonly errors: readonly DeliveryValidationError[];
  readonly warnings: readonly DeliveryWarning[];
}

const error = (id: DeliveryFieldId, reason: DeliveryValidationReason): DeliveryValidationError => ({
  id,
  reason,
  messageKey: deliveryValidationMessageKey(id, reason),
});

// Java `isNullOrEmpty`: no trim.
const filled = (text: string | null): boolean => text !== null && text.length > 0;

/**
 * Minutes from the delivery to the placenta (negative: before it). Null when either date and time is unreadable.
 * `WomenDeliveryDetailsActivity.placentaIntervalMinutes` (625-633), whole minutes.
 */
export function placentaIntervalMinutes(
  deliveredOn: string | null | undefined,
  deliveredAt: string | null | undefined,
  placentaOn: string | null | undefined,
  placentaAt: string | null | undefined,
): number | null {
  const delivery = parseWallMinutes(deliveredOn, deliveredAt);
  const placenta = parseWallMinutes(placentaOn, placentaAt);
  return delivery === null || placenta === null ? null : Math.trunc(placenta - delivery);
}

/** `warnIfProlongedThirdStage` (649-662): more than 30 minutes. */
export function isProlongedThirdStage(intervalMinutes: number): boolean {
  return intervalMinutes > DELIVERY_LIMITS.placentaIntervalWarnMinutes;
}

/**
 * Stage 3's Save rules, `WomenDeliveryDetailsActivity.validateFields` (123-373), in its order. Android stops at the
 * first error; this returns every error in that order (the app shows a count per tab), skipping a check whose input
 * is itself invalid, so the FIRST error is always Android's. Which inputs are needed comes from the field data
 * (`required`, `visibleWhen`); an input the form does not show never blocks Save.
 *
 * Kept from Android, on purpose: the delivery must be strictly before the current minute while the placenta may
 * equal it (A 171 vs 261), and the active-labour check is skipped when its value cannot be read (A 192).
 * Changed: the prolonged-third-stage warning is returned whenever the answers are valid, so the app can show it on
 * any change; Android fires it only when a placenta date or time is picked (A 649).
 */
export function validateDelivery(input: DeliveryInput, context: DeliveryContext, now: number): DeliveryValidation {
  assertEpochMs(now);
  const errors: DeliveryValidationError[] = [];
  const warnings: DeliveryWarning[] = [];
  const text = (id: DeliveryFieldId): string | null => answerText(input[id]);
  const nowMinute = wallMinutesOfNow(now, context.utcOffsetMinutes);

  const isNeeded = (id: DeliveryFieldId): boolean => {
    const { required } = getDeliveryField(id);
    if (required === 'always') return true;
    if (required === 'whenShown') return isDeliveryFieldVisible(id, input);
    if (required === 'liveBirth') return text(F.BIRTH_TYPE) === V.LIVE_BIRTH;
    return false;
  };
  // True when the input is not needed or is filled; otherwise records `mandatory`.
  const need = (id: DeliveryFieldId): boolean => {
    if (!isNeeded(id)) return true;
    const answer = input[id];
    // A 205 trims only Mode of Delivery; every other text is checked as typed. DEVIATION (decided 2026-12-09):
    // every text is trimmed here, so a whitespace-only "Please specify" / "Specify" text counts as empty
    // (Android accepts it and then saves the main value without the text).
    const ok = Array.isArray(answer) ? answer.some((item) => filled(javaTrim(item))) : filled(trimmed(text(id)));
    if (!ok) errors.push(error(id, 'mandatory'));
    return ok;
  };

  // Delivery date and time: A 132-198.
  const dateOk = need(F.DATE_OF_DELIVERY);
  const timeOk = need(F.TIME_OF_DELIVERY);
  let delivery: number | null = null;
  if (dateOk && timeOk) {
    delivery = parseWallMinutes(text(F.DATE_OF_DELIVERY), text(F.TIME_OF_DELIVERY));
    if (delivery === null) {
      errors.push(error(F.DATE_OF_DELIVERY, 'mandatory')); // A 157-160: unreadable counts as empty
    } else if (!(delivery < nowMinute)) {
      errors.push(error(F.DATE_OF_DELIVERY, 'future')); // A 171-177
      delivery = null;
    } else {
      const [labourDate, labourTime] = splitOnFirstSpace(context.activeLabourDiagnosed);
      const labour = parseWallMinutes(labourDate, labourTime);
      if (labour !== null && !(delivery > labour)) errors.push(error(F.DATE_OF_DELIVERY, 'beforeActiveLabour')); // A 192-198
    }
  }

  // Mode, perineal tear: A 205-221, 529-558.
  if (need(F.MODE_OF_DELIVERY)) need(F.MODE_OF_DELIVERY_OTHER);
  if (need(F.PERINEAL_TEAR)) need(F.PERINEAL_TEAR_DEGREE);

  // Placenta: A 223-287.
  need(F.PLACENTA_STATUS);
  const placentaDateOk = need(F.PLACENTA_DATE);
  const placentaTimeOk = need(F.PLACENTA_TIME);
  if (placentaDateOk && placentaTimeOk && delivery !== null) {
    const placenta = parseWallMinutes(text(F.PLACENTA_DATE), text(F.PLACENTA_TIME));
    if (placenta === null) {
      errors.push(error(F.PLACENTA_DATE, 'mandatory')); // A 253-259
    } else if (placenta > nowMinute) {
      errors.push(error(F.PLACENTA_DATE, 'future')); // A 261-267
    } else {
      const interval = Math.trunc(placenta - delivery);
      if (interval <= 0) errors.push(error(F.PLACENTA_TIME, 'notAfterDelivery')); // A 273-279
      else if (interval > DELIVERY_LIMITS.placentaIntervalMaxMinutes) errors.push(error(F.PLACENTA_TIME, 'tooLate')); // A 281-287
      else if (isProlongedThirdStage(interval)) warnings.push({ kind: 'prolongedThirdStage', minutes: interval });
    }
  }

  // Abnormality (optional), AMTSL: A 289-301, 560-580.
  need(F.PLACENTA_ABNORMALITY_DETAILS);
  if (need(F.AMTSL)) need(F.AMTSL_OTHER);
  const medications = input[F.AMTSL];
  if (Array.isArray(medications) && medications.length > 1 && medications.includes(V.NONE)) errors.push(error(F.AMTSL, 'exclusiveOption'));

  // Newborn: A 303-369.
  need(F.BIRTH_TYPE);
  need(F.SEX);
  if (text(F.BIRTH_TYPE) === V.LIVE_BIRTH) {
    const apgar1Ok = need(F.APGAR_1_MIN);
    const apgar5Ok = need(F.APGAR_5_MIN);
    if (apgar1Ok && !apgarInRange(text(F.APGAR_1_MIN))) errors.push(error(F.APGAR_1_MIN, 'outOfRange'));
    if (apgar5Ok && !apgarInRange(text(F.APGAR_5_MIN))) errors.push(error(F.APGAR_5_MIN, 'outOfRange'));
    for (const id of [F.RESUSCITATION, F.BIRTH_WEIGHT, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR, F.GESTATION] as const) need(id);
  }

  // Birth weight: digits only, at most 5 (the input's own limit; a form that bypassed the keystroke filter must not
  // store text). Checked for a Live and a Still birth when filled; Still Birth stays optional and empty is fine.
  // Admin bounds only (no Android rule), Live Birth only, like Android's "weight required" rule (decided 2026-12-09:
  // a configured minimum must never block recording a small stillbirth). Trimmed like the stored value.
  const configured = context.birthWeightBounds;
  const bounds = configured !== undefined && (configured.min !== undefined || configured.max !== undefined) ? configured : undefined;
  const weight = trimmed(text(F.BIRTH_WEIGHT));
  const birthType = text(F.BIRTH_TYPE);
  if (weight !== null && weight !== '' && (birthType === V.LIVE_BIRTH || birthType === V.STILLBIRTH)) {
    if (!BIRTH_WEIGHT_DIGITS.test(weight)) {
      errors.push({ ...error(F.BIRTH_WEIGHT, 'outOfRange'), ...(bounds ? { bounds } : {}) });
    } else if (bounds && birthType === V.LIVE_BIRTH) {
      const grams = Number(weight);
      if ((bounds.min !== undefined && grams < bounds.min) || (bounds.max !== undefined && grams > bounds.max)) {
        errors.push({ ...error(F.BIRTH_WEIGHT, 'outOfRange'), bounds });
      }
    }
  }

  // Congenital anomalies: A 582-613. Android asks for the "Other" text only when the picked value IS "Other"
  // (A 600-611, `text.equals("Other")`), so with several picks the text is not required.
  if (need(F.CONGENITAL_ANOMALY) && need(F.CONGENITAL_ANOMALY_TYPES)) {
    const picked = input[F.CONGENITAL_ANOMALY_TYPES];
    if (Array.isArray(picked) && picked.length === 1 && picked[0] === V.OTHER) need(F.CONGENITAL_ANOMALY_OTHER);
  }

  return { errors, warnings };
}

// Birth weight as typed: digits only, at most the input's own length (`DELIVERY_INPUT_LIMITS`, Android maxLength 5).
const BIRTH_WEIGHT_DIGITS = new RegExp(`^\\d{1,${DELIVERY_INPUT_LIMITS[F.BIRTH_WEIGHT].maxDigits}}$`);

// Android reads the stored value as text and calls toInt(): "0".."10" only (digits, no sign, no padding).
function apgarInRange(score: string | null): boolean {
  if (score === null || !/^\d+$/.test(score)) return false;
  const value = Number(score);
  return value >= DELIVERY_LIMITS.apgar.min && value <= DELIVERY_LIMITS.apgar.max;
}

// A 186: `trim().split(" ", limit = 2)`.
function splitOnFirstSpace(value: string | null): readonly [string | undefined, string | undefined] {
  if (value === null) return [undefined, undefined];
  const trimmedValue = javaTrim(value);
  const at = trimmedValue.indexOf(' ');
  return at < 0 ? [trimmedValue, undefined] : [trimmedValue.slice(0, at), trimmedValue.slice(at + 1)];
}

const trimmed = (value: string | null): string | null => (value === null ? null : javaTrim(value));
