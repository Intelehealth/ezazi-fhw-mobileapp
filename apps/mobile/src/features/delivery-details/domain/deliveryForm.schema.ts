import { z } from 'zod';
import {
  DELIVERY_FIELDS,
  DELIVERY_FIELD_ID as F,
  DELIVERY_LIMITS,
  deliveryValidationMessageKey,
  isDeliveryFieldVisible,
  validateDelivery,
} from '@ezazi/clinical-rules';
import type { BirthWeightBounds, DeliveryFieldId, DeliveryValidationError, DeliveryWarning } from '@ezazi/clinical-rules';

import type { FieldView } from '@/core/config/published';
import { nowMs, utcOffsetMinutesAt } from '@/core/utils/datetime';

import { toDeliveryInput, type DeliveryFormValues } from './deliveryForm';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** What the Save rules need besides the answers. */
export interface DeliveryRuleContext {
  /** The visit's ACTIVE_LABOR_DIAGNOSED value as stored, or null (that check is then skipped, as Android). */
  activeLabourDiagnosed: string | null;
  /** The admin's birth weight limits; empty: none (Android). */
  birthWeightBounds: BirthWeightBounds;
  /** Every input as the admin configured it; the mandatory flag of an optional input adds to the package's rule. */
  fields: Readonly<Record<DeliveryFieldId, FieldView>>;
}

export interface DeliveryRuleResult {
  errors: readonly DeliveryValidationError[];
  warnings: readonly DeliveryWarning[];
}

const isEmpty = (value: string | string[] | undefined): boolean =>
  value === undefined || (Array.isArray(value) ? value.length === 0 : value.trim() === '');

/**
 * Android's Save rules (`validateDelivery`, in the package) plus one thing it cannot know: an admin may make an input
 * Android leaves optional mandatory (placental or cord abnormality, type of stillbirth). The admin's flag adds only
 * there: for every other input the package's rule is the rule (a stillbirth never needs the live-birth inputs), and an
 * admin can neither loosen nor tighten it.
 */
export function collectDeliveryErrors(values: DeliveryFormValues, context: DeliveryRuleContext, now: number): DeliveryRuleResult {
  const input = toDeliveryInput(values);
  const { errors, warnings } = validateDelivery(
    input,
    {
      activeLabourDiagnosed: context.activeLabourDiagnosed,
      utcOffsetMinutes: utcOffsetMinutesAt(now),
      birthWeightBounds: context.birthWeightBounds,
    },
    now,
  );
  const extra: DeliveryValidationError[] = [];
  for (const field of DELIVERY_FIELDS) {
    if (field.required !== 'optional' || !context.fields[field.id].required) continue;
    if (!isDeliveryFieldVisible(field.id, input) || !isEmpty(values[field.id])) continue;
    extra.push({ id: field.id, reason: 'mandatory', messageKey: deliveryValidationMessageKey(field.id, 'mandatory') });
  }
  return { errors: [...errors, ...extra], warnings };
}

/** "300–7000 g", "at least 300 g" or "at most 7000 g": the admin's birth weight limits for the message. */
function rangeText(bounds: BirthWeightBounds, t: Translate): string {
  const { min, max } = bounds;
  if (min !== undefined && max !== undefined) return t('delivery.range.between', { min, max });
  if (min !== undefined) return t('delivery.range.atLeast', { min });
  return t('delivery.range.atMost', { max: max ?? 0 });
}

/** An error's text: the key from the package, filled with the limit it names. */
export function deliveryErrorMessage(error: DeliveryValidationError, t: Translate): string {
  if (error.bounds) return t(error.messageKey, { range: rangeText(error.bounds, t) });
  // A birth weight that is not a whole number of up to 5 digits, with no admin limits to quote.
  if (error.id === F.BIRTH_WEIGHT && error.reason === 'outOfRange') return t(error.messageKey, { range: t('delivery.range.digits') });
  return t(error.messageKey, { minutes: DELIVERY_LIMITS.placentaIntervalMaxMinutes });
}

/** The prolonged-third-stage caution (Android's toast), with the limit from the package. */
export function deliveryWarningMessage(warning: DeliveryWarning, t: Translate): string {
  return t(`delivery.warning.${warning.kind}`, { minutes: DELIVERY_LIMITS.placentaIntervalWarnMinutes });
}

/** The form's zod schema: each Save error is reported on its input. `now` is read when the rules run, not when the form opens. */
export function createDeliveryFormSchema(context: DeliveryRuleContext, t: Translate) {
  return z.custom<DeliveryFormValues>().superRefine((values, issues) => {
    for (const error of collectDeliveryErrors(values, context, nowMs()).errors) {
      issues.addIssue({ code: 'custom', path: [error.id], message: deliveryErrorMessage(error, t) });
    }
  });
}
