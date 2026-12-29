import { buildDeliveryObs, validateDelivery } from '@ezazi/clinical-rules';
import type { DeliveryConceptKey } from '@ezazi/clinical-rules';

import * as obsConcepts from '@/core/db/constants/obs';
import { encounterRepo, visitRepo } from '@/core/db/repositories';
import { SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { newUuid } from '@/core/db/uuid';
import { obsWrites } from '@/core/useCases';
import { logger } from '@/core/utils/logger';
import { utcIsoTimestamp, utcOffsetMinutesAt } from '@/core/utils/datetime';

import type { SaveDeliveryInput, SaveDeliveryResult } from '../domain/deliverySave.types';
import { readDeliveryContext } from './deliveryReader';

// Every package concept key is an exported uuid constant: a missing one fails the build here, not at save time.
const CONCEPTS: Readonly<Record<DeliveryConceptKey, string>> = obsConcepts;

/**
 * Saves the Stage 3 delivery form in ONE transaction, as Android's `DeliveryDetailsRepository.saveDeliveryDetails`
 * (A 16-44) but atomic (Android is not: a retry duplicates obs and Decision Pending is set even when the first card
 * fails). In order, parent before child:
 *   1. the DELIVERY_OUTCOME_STAGE3 encounter, timed when the form was opened;
 *   2. one obs per non-empty answer (the package decides which, hidden inputs never).
 * Since 2026-12-29 it writes no postpartum card, Decision Pending or VISIT_RISK (see the end of the save).
 * Child rows (obs) go through `core/useCases`, which marks their parent in the same transaction
 * (DB_CONVENTIONS: the push collects a child only through its parent).
 * Nothing is written when the answers are invalid or the visit already has a delivery. No clock is read: the
 * caller passes `now` and `openedAtMs`.
 */
export function saveDelivery(input: SaveDeliveryInput, on: DbHandle): SaveDeliveryResult {
  try {
    return transact((tx): SaveDeliveryResult => {
      // No FK on the tables: without this a save for an unknown visit would write orphan rows.
      if (!visitRepo.findPatientUuidByVisit(input.visitUuid, tx)) throw new Error(`unknown visit ${input.visitUuid}`);
      const context = readDeliveryContext(input.visitUuid, tx);
      // Double tap, or a second device-side attempt: the first save wins (Android has no guard).
      if (context.deliveryExists || context.postpartumStarted) return { kind: 'alreadySaved' };

      const validation = validateDelivery(
        input.input,
        {
          activeLabourDiagnosed: context.activeLabourDiagnosed,
          utcOffsetMinutes: utcOffsetMinutesAt(input.now),
          birthWeightBounds: input.birthWeightBounds,
        },
        input.now,
      );
      if (validation.errors.length > 0) return { kind: 'invalid', errors: validation.errors };

      const drafts = buildDeliveryObs(input.input);
      const encounterUuid = newUuid();
      encounterRepo.insertDeliveryOutcomeStage3(
        {
          uuid: encounterUuid,
          visituuid: input.visitUuid,
          encounter_time: utcIsoTimestamp(input.openedAtMs),
          provider_uuid: input.writer.providerUuid,
          voided: VOIDED_NO,
          sync: SYNC_DIRTY,
        },
        tx,
      );
      const createdDate = utcIsoTimestamp(input.now);
      obsWrites.recordObsMany(
        drafts.map((draft) => {
          const conceptuuid = CONCEPTS[draft.conceptKey];
          if (!conceptuuid) throw new Error(`No concept uuid for ${draft.conceptKey}`);
          return {
            encounteruuid: encounterUuid,
            conceptuuid,
            value: draft.value,
            comment: null, // Android's mapper leaves it unset
            creator: null, // Android's mapper sets only creatoruuid (DeliveryDetailsObsMapper 20-26)
            creatoruuid: input.writer.creatorUuid,
            voided: VOIDED_NO,
            created_date: createdDate,
          };
        }),
        tx,
      );

      // 2026-12-29: no postpartum card, Decision Pending or VISIT_RISK here any more. The first card of each person is
      // written at the postpartum monitoring set-up, for a Yes only, and Decision Pending / VISIT_RISK with it; until
      // then the visit keeps its score. Android wrote Stage3_Hour1_1 + NORMAL, Decision Pending 'false' and VISIT_RISK
      // '0' here (DeliveryDetailsRepository 16-44).
      return { kind: 'saved', encounterUuid, warnings: validation.warnings };
    }, on);
  } catch (error: unknown) {
    logger.error('[deliveryDetails] save failed and was rolled back', input.visitUuid, error);
    return { kind: 'failed', error };
  }
}
