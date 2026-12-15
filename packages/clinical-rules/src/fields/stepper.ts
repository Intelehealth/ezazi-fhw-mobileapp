import { ALERT_THRESHOLDS } from '../ranges/alertThresholds';
import { boundsFromLimits } from '../ranges/inputBounds';
import { INFUSION_INPUT_LIMITS, INPUT_LIMITS } from '../ranges/inputLimits';
import { getRangeFor } from '../ranges/rangeProfiles';
import { STEPPER_STEPS } from '../ranges/stepperSteps';
import type { AlertThreshold, InputLimits, RangeSource, StepperId } from '../ranges/types';

/** A stepper's bounds, first value and step. Every number comes from Android data or `STEPPER_STEPS`. */
export interface StepperSpec {
  readonly min: number;
  readonly max: number;
  readonly base: number; // what the first + fills an empty field with
  readonly step: number;
  readonly fractionDigits: number; // decimals a value keeps (typing limit)
}

const LIMITS: Readonly<Partial<Record<StepperId, InputLimits>>> = { ...INPUT_LIMITS, ...INFUSION_INPUT_LIMITS };
const THRESHOLDS: Readonly<Partial<Record<StepperId, AlertThreshold>>> = ALERT_THRESHOLDS;

/**
 * Min and max are the client's validation range (else the input limit); the base is the lowest
 * valid value that is not an alert (decided 2026-10-23), e.g. FHR 110, Contractions 3.
 */
export function getStepperSpec(id: StepperId, ranges: RangeSource): StepperSpec {
  const limits = LIMITS[id];
  const fractionDigits = limits?.kind === 'decimal' ? limits.maxFractionDigits : 0;
  // Android has no range for some inputs; the keystroke limit is then the only bound.
  const { min, max } = getRangeFor(ranges, id) ?? boundsFromLimits(limits);
  const step = STEPPER_STEPS[id];
  const threshold = THRESHOLDS[id];

  let base = min;
  if (threshold?.below !== undefined) base = Math.max(base, threshold.below);
  if (threshold?.atOrBelow !== undefined) base = Math.max(base, threshold.atOrBelow + step);

  return { min, max, base: Number(Math.min(base, max).toFixed(fractionDigits)), step, fractionDigits };
}
