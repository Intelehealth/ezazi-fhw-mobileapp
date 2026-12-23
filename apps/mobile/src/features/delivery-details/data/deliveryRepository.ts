import { buildDeliveryObs, getPostpartumStart, validateDelivery } from '@ezazi/clinical-rules';
import type { DeliveryConceptKey } from '@ezazi/clinical-rules';

import { writeCard } from '@/core/db/card';
import * as obsConcepts from '@/core/db/constants/obs';
import { DECISION_PENDING, VISIT_RISK } from '@/core/db/constants/visit';
import { encounterRepo, visitAttributeRepo, visitRepo } from '@/core/db/repositories';
import { SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { newUuid } from '@/core/db/uuid';
import { obsWrites, visitAttributeWrites } from '@/core/useCases';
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
 *   2. one obs per non-empty answer (the package decides which, hidden inputs never);
 *   3. the first postpartum card `Stage3_Hour1_1` with its NORMAL marker, timed now;
 *   4. Decision Pending 'false', only when it differs (Android returns early otherwise);
 *   5. VISIT_RISK '0', only because the first card was created, and the visit marked for sync.
 * Child rows (obs, visit attributes) go through `core/useCases`, which marks their parent in the same transaction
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

      const start = getPostpartumStart(input.now);
      const firstCardUuid = writeCard(
        {
          visitUuid: input.visitUuid,
          cardName: start.cardName,
          encounterTime: start.encounterTime,
          privacyNoticeValue: start.privacyNoticeValue,
          marker: start.marker,
        },
        input.writer,
        tx,
      );

      // Android (VisitsDAO.updateVisitDecisionPendingFlag 646-657) returns early when Decision Pending already has this
      // value, UPDATES an existing row only (never inserts one) and unsyncs the visit only when a row changed.
      const currentDecision = visitAttributeRepo.findValue(input.visitUuid, DECISION_PENDING, tx);
      if (currentDecision !== start.decisionPending) {
        visitAttributeWrites.updateVisitAttribute(input.visitUuid, DECISION_PENDING, start.decisionPending, tx);
      }
      // Android DeliveryDetailsRepository 39: upsertVisitAttribute always rewrites VISIT_RISK "0" and marks it for sync,
      // even when it is already "0" (decided 2026-12-15). The visit is marked with it: the push sends a visit's
      // attributes only with a dirty visit, so a risk written under a clean visit would never reach the server.
      visitAttributeWrites.rewriteVisitAttribute(input.visitUuid, VISIT_RISK, start.visitRisk, tx);

      return { kind: 'saved', encounterUuid, firstCardUuid, warnings: validation.warnings };
    }, on);
  } catch (error: unknown) {
    logger.error('[deliveryDetails] save failed and was rolled back', input.visitUuid, error);
    return { kind: 'failed', error };
  }
}
