/**
 * Which visits have the Stage 3 delivery form open right now. While one is open, the card scan writes nothing for
 * that visit (no card, no Decision Pending, no Missed marker) and reports no due time, so no alarm is armed for it:
 * the nurse who has ended Stage 2 is not handed a Stage 2 card mid-form. When the form closes, the feature rescans
 * (`features/delivery-details/data/deliveryFormSession.ts`) and the running stage carries on; once the delivery is
 * saved, the Stage 3 card exists and the engine leaves Stage 3 cards alone for good.
 *
 * Deviation from Android, where Stage 2 keeps running while the form is open (decided 2026-12-09, app ADR-0011).
 * In memory on purpose: an app kill or crash clears it and the visit resumes, exactly like a cancelled form.
 *
 * Counted per visit: two forms opened for the same visit (a remount, a double navigation) hold it twice, and the
 * visit is released only when BOTH have ended, so one form closing never frees a visit another still holds. A form
 * that never ends (a leaked session) keeps its visit paused until the app restarts (nothing outside tests calls
 * `resetDeliveryFormGate()`; a form that unmounts releases its own hold); there is no timeout, because a form can legitimately stay open for a long time.
 */
const open = new Map<string, number>();
// Bumped by every reset: a hold taken before a reset (a previous user's form) must not release one taken after it.
let epoch = 0;

/** Takes one hold and returns the epoch it belongs to; pass it to `endDeliveryForm`. */
export function beginDeliveryForm(visitUuid: string): number {
  open.set(visitUuid, (open.get(visitUuid) ?? 0) + 1);
  return epoch;
}

/** Releases one hold. An end without a matching begin, or one from before the last reset (stale `heldInEpoch`), is ignored. */
export function endDeliveryForm(visitUuid: string, heldInEpoch: number = epoch): void {
  if (heldInEpoch !== epoch) return;
  const holds = open.get(visitUuid) ?? 0;
  if (holds <= 1) open.delete(visitUuid);
  else open.set(visitUuid, holds - 1);
}

export function isDeliveryFormOpen(visitUuid: string): boolean {
  return open.has(visitUuid);
}

/** For tests: forgets every open form. Not called at logout; a form that unmounts releases its own hold. */
export function resetDeliveryFormGate(): void {
  epoch += 1;
  open.clear();
}
