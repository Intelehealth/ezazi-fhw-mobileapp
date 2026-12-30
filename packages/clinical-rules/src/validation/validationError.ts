import { validationMessageKey } from '../constants';
import type { FieldId, InfusionInputId } from '../constants';
import type { RangeUnit, ValidationRange } from '../ranges/types';
import type { ValidationError, ValidationReason } from './types';

export function validationError(
  id: FieldId | InfusionInputId,
  reason: ValidationReason,
  range: ValidationRange | null = null,
): ValidationError {
  return { id, reason, range, messageKey: validationMessageKey(id, reason) };
}

// 2026-12-11: Android prints a range bound the way its message string formats it: `temp_error_new` uses %.1f
// ("89.6 and 109.0 °F"); the Stage 1 pulse / BP / FHR / duration / infusion messages use %d or %s (whole numbers).
const MESSAGE_FRACTION_DIGITS: Readonly<Partial<Record<RangeUnit, number>>> = { degF: 1 };

/** One bound of a range as Android's message prints it ("109.0" for a temperature, "220" for Baseline FHR). */
export function formatRangeBound(value: number, unit: RangeUnit): string {
  const digits = MESSAGE_FRACTION_DIGITS[unit];
  return digits === undefined ? String(value) : value.toFixed(digits);
}

/** The `min` and `max` a range message is filled with, printed as Android does; empty for a message without a range. */
export function rangeMessageValues(range: ValidationRange | null): { min?: string; max?: string } {
  if (!range) return {};
  return { min: formatRangeBound(range.min, range.unit), max: formatRangeBound(range.max, range.unit) };
}

export function isInRange(value: number, range: ValidationRange): boolean {
  return value >= range.min && value <= range.max;
}

// Java `s != null && s.length() > 0`: no trim.
export function isFilled(text: string | null | undefined): text is string {
  return text !== null && text !== undefined && text.length > 0;
}
