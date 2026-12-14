import { beginDeliveryForm, endDeliveryForm } from '@/core/services/cardGeneration';
import { scanAndRearm } from '@/core/services/monitor';
import { logger } from '@/core/utils/logger';

/**
 * Holds the visit's Stage 1/2 cards while the delivery form is open and lets them go when it closes.
 * Open it when the form appears; call `close()` when it goes away, saved or not. Closing without a save
 * returns the nurse to the Timeline with the running stage carrying on (decided 2026-12-09); closing after a
 * save rescans too, and finds the Stage 3 card, so Stage 1/2 never write another card for the visit.
 */
export function openDeliveryFormSession(visitUuid: string): { close: () => Promise<void> } {
  const epoch = beginDeliveryForm(visitUuid);
  let closed = false;
  return {
    close: async () => {
      if (closed) return;
      closed = true;
      endDeliveryForm(visitUuid, epoch);
      try {
        await scanAndRearm('stageChange');
      } catch (error: unknown) {
        // The visit is released either way; the next alarm or return to the app scans it.
        logger.error('[deliveryDetails] rescan after the form closed failed', visitUuid, error);
      }
    },
  };
}
