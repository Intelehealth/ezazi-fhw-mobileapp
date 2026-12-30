import { buildDeliveryObs, validateDelivery } from '@ezazi/clinical-rules';
import type { DeliveryConceptKey, DeliveryInput } from '@ezazi/clinical-rules';

import * as obsConcepts from '@/core/db/constants/obs';
import { readDeliveryRecord } from '@/core/delivery/deliveryRecord';
import { encounterRepo, obsRepo, visitRepo } from '@/core/db/repositories';
import { SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { newUuid } from '@/core/db/uuid';
import { obsWrites } from '@/core/useCases';
import { logger } from '@/core/utils/logger';
import { utcIsoTimestamp, utcOffsetMinutesAt } from '@/core/utils/datetime';

import { LOCKED_IN_EDIT } from '../domain/deliveryForm';
import type {
  SaveDeliveryInput,
  SaveDeliveryResult,
  UpdateDeliveryInput,
  UpdateDeliveryResult,
} from '../domain/deliverySave.types';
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

/**
 * Edit of a saved delivery (decided 2026-12-29; Android cannot edit one), in ONE transaction, as a Stage 1/2 card edit:
 * a changed answer's row is rewritten in place (same uuid, its `created_date` kept), a new answer is a new row, and an
 * answer the form now hides (e.g. the tear degree after Perineal tear → No) is voided. The encounter keeps its time and
 * is marked for sync through `core/useCases`. The locked inputs (`LOCKED_IN_EDIT`) always keep their stored value.
 * Only the visit holder, and only while the visit is open; nothing is written when nothing changed.
 */
export function updateDelivery(input: UpdateDeliveryInput, on: DbHandle): UpdateDeliveryResult {
  try {
    return transact((tx): UpdateDeliveryResult => {
      const record = readDeliveryRecord(input.visitUuid, tx);
      if (!record) return { kind: 'notEditable', reason: 'noDelivery' };
      if (encounterRepo.findVisitCompleteUuid(input.visitUuid, tx)) return { kind: 'notEditable', reason: 'visitClosed' };
      if (!visitRepo.hasProviderAccess(input.visitUuid, input.writer.providerUuid, tx)) {
        return { kind: 'notEditable', reason: 'notVisitHolder' };
      }

      const answers: DeliveryInput = {
        ...input.input,
        ...Object.fromEntries(LOCKED_IN_EDIT.map((id) => [id, record.input[id]])),
      };

      const context = readDeliveryContext(input.visitUuid, tx);
      const validation = validateDelivery(
        answers,
        {
          activeLabourDiagnosed: context.activeLabourDiagnosed,
          utcOffsetMinutes: utcOffsetMinutesAt(input.now),
          birthWeightBounds: input.birthWeightBounds,
        },
        input.now,
      );
      if (validation.errors.length > 0) return { kind: 'invalid', errors: validation.errors };

      // The stored rows by concept, newest first; Android writes one row per concept, an extra one is voided.
      const storedByConcept = new Map<string, { uuid: string; value: string | null }[]>();
      for (const row of obsRepo.listByEncounter(record.encounterUuid, tx)) {
        if (!row.conceptuuid) continue;
        storedByConcept.set(row.conceptuuid, [...(storedByConcept.get(row.conceptuuid) ?? []), row]);
      }
      const deliveryConcepts = new Set<string>(Object.values(CONCEPTS));

      const toAdd: { conceptuuid: string; value: string }[] = [];
      const toRewrite: { uuid: string; value: string }[] = [];
      const toVoid: string[] = [];
      const wanted = new Set<string>();
      for (const draft of buildDeliveryObs(answers)) {
        const conceptuuid = CONCEPTS[draft.conceptKey];
        if (!conceptuuid) throw new Error(`No concept uuid for ${draft.conceptKey}`);
        wanted.add(conceptuuid);
        const [current, ...extra] = storedByConcept.get(conceptuuid) ?? [];
        toVoid.push(...extra.map((row) => row.uuid));
        if (!current) toAdd.push({ conceptuuid, value: draft.value });
        else if (current.value !== draft.value) toRewrite.push({ uuid: current.uuid, value: draft.value });
      }
      // A delivery answer no longer given is voided; rows of other concepts on the encounter are never touched.
      for (const [conceptuuid, rows] of storedByConcept) {
        if (deliveryConcepts.has(conceptuuid) && !wanted.has(conceptuuid)) toVoid.push(...rows.map((row) => row.uuid));
      }
      if (toAdd.length + toRewrite.length + toVoid.length === 0) return { kind: 'unchanged' };

      const createdDate = utcIsoTimestamp(input.now);
      obsWrites.recordObsMany(
        toAdd.map((row) => ({
          encounteruuid: record.encounterUuid,
          conceptuuid: row.conceptuuid,
          value: row.value,
          comment: null,
          creator: null,
          creatoruuid: input.writer.creatorUuid,
          voided: VOIDED_NO,
          created_date: createdDate,
        })),
        tx,
      );
      for (const row of toRewrite) {
        obsWrites.editObs(row.uuid, { value: row.value, creatoruuid: input.writer.creatorUuid }, tx);
      }
      if (toVoid.length > 0) {
        // No use case voids obs yet (as the card edit): the parent is marked here, in the same transaction.
        obsRepo.markVoided(toVoid, tx);
        encounterRepo.markDirty(record.encounterUuid, tx);
      }
      return {
        kind: 'updated',
        rewritten: toRewrite.length,
        added: toAdd.length,
        voided: toVoid.length,
        warnings: validation.warnings,
      };
    }, on);
  } catch (error: unknown) {
    logger.error('[deliveryDetails] update failed and was rolled back', input.visitUuid, error);
    return { kind: 'failed', error };
  }
}
