import type { AlertThreshold } from '../ranges/types';

/** Java `String.equalsIgnoreCase`, which Android uses for every option match. */
export const equalsIgnoreCase = (a: string, b: string): boolean =>
  a.length === b.length && a.toUpperCase() === b.toUpperCase();

/** Red when any set bound is crossed, with Android's exact comparison. NaN crosses none (as Java). */
export function isPastThreshold(value: number, t: AlertThreshold): boolean {
  return (
    (t.below !== undefined && value < t.below) ||
    (t.atOrBelow !== undefined && value <= t.atOrBelow) ||
    (t.above !== undefined && value > t.above) ||
    (t.atOrAbove !== undefined && value >= t.atOrAbove)
  );
}
