import { INFUSION_INPUT_LIMITS, INPUT_LIMITS } from './inputLimits';
import type { InputLimits, RangeLimit } from './types';

const LIMITS: Readonly<Record<string, InputLimits>> = { ...INPUT_LIMITS, ...INFUSION_INPUT_LIMITS };

/** The widest value an input box accepts: Android's keystroke limit. `{0, 0}` for text or no limit. */
export function boundsFromLimits(limits: InputLimits | undefined): RangeLimit {
  if (limits?.kind === 'integer') return { min: 0, max: 10 ** limits.maxDigits - 1 };
  if (limits?.kind === 'decimal') {
    return { min: 0, max: 10 ** limits.maxIntegerDigits - 10 ** -limits.maxFractionDigits };
  }
  return { min: 0, max: 0 };
}

/** The keystroke limit of a field or input id, if it has one. */
export function inputLimitsOf(id: string): InputLimits | undefined {
  return LIMITS[id];
}

/** Decimals a value of this input may have: 0 unless its box takes decimals. */
export function fractionDigitsOf(id: string): number {
  const limits = LIMITS[id];
  return limits?.kind === 'decimal' ? limits.maxFractionDigits : 0;
}
