import {
  DECISION_PENDING_SET,
  FIELD_CONCEPT_KEY,
  FIELD_ID,
  RISK_FIELD_IDS,
  isNoResponse,
  javaTrim,
  buildEditedCardObs,
  buildNewCardObs,
  computeVisitRisk,
  DECISION_PENDING_CLEARED,
  STAGE1_OUTCOME,
  STAGE2_OUTCOME,
  decideEndStage1,
  decideEndStage2,
  decideSos,
  encodeMedicine,
  formatVisitRisk,
  parseUtcTimestamp,
} from '@ezazi/clinical-rules';
import type {
  CardInput,
  CardNotes,
  ConceptKey,
  EndStage1Decision,
  EndStage2Decision,
  EndStage2Details,
  FieldId,
  ObsDraft,
  OutcomeConceptKey,
  OutcomeDetails,
  SosBlockReason,
  Stage1OutcomeId,
  Stage2OutcomeId,
  Stage2OutcomeObs,
  StoredObs,
} from '@ezazi/clinical-rules';

import { writeCard } from '@/core/db/card';
import {
  DELIVERY_OUTCOME_STAGE3,
  encounterTypeName,
  encounterTypeUuid,
  LCG_SOS,
} from '@/core/db/constants/encounter';
import * as obsConcepts from '@/core/db/constants/obs';
import { DECISION_PENDING, VISIT_RISK } from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, visitAttributeRepo, visitRepo } from '@/core/db/repositories';
import { SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { newUuid } from '@/core/db/uuid';
import type { WriterIdentity } from '@/core/session/writerIdentity';
import { obsWrites, visitAttributeWrites } from '@/core/useCases';
import { localIsoTimestamp, utcIsoTimestamp } from '@/core/utils/datetime';

const CONCEPTS = obsConcepts as unknown as Readonly<
  Record<ConceptKey | OutcomeConceptKey | Stage2OutcomeObs['conceptKey'], string>
>;

const FIELD_BY_CONCEPT = new Map<string, FieldId>(
  (Object.entries(FIELD_CONCEPT_KEY) as [FieldId, ConceptKey][]).map(([fieldId, key]) => [CONCEPTS[key], fieldId]),
);

const obsRow = (
  encounterUuid: string,
  conceptKey: ConceptKey | OutcomeConceptKey | Stage2OutcomeObs['conceptKey'],
  value: string,
  comment: string | null,
  writer: WriterIdentity,
) => ({
  encounteruuid: encounterUuid,
  conceptuuid: CONCEPTS[conceptKey],
  value,
  comment,
  creator: writer.creatorUuid,
  creatoruuid: writer.creatorUuid,
  voided: VOIDED_NO,
});

/**
 * Recomputes VISIT_RISK as Android does after every save (PartogramDataCaptureActivity 769-773): the attribute is
 * always rewritten and marked for sync, even when the score is unchanged, and the visit is marked for sync
 * (upsertVisitAttribute + updateVisitSync; decided 2026-12-15).
 */
export function refreshVisitRisk(visitUuid: string, now: number, on: DbHandle): string {
  const latest = obsRepo
    .getLatestObsByVisitAndConcepts(visitUuid, RISK_FIELD_IDS.map((id) => CONCEPTS[FIELD_CONCEPT_KEY[id]]), on)
    .flatMap((row) => {
      const fieldId = row.conceptuuid ? FIELD_BY_CONCEPT.get(row.conceptuuid) : undefined;
      return fieldId ? [{ fieldId, comment: row.comment }] : [];
    });
  const cervix = obsRepo.listCervixReadingsByVisit(visitUuid, on).flatMap((row) => {
    const at = parseUtcTimestamp(row.encounterTime);
    return at === null ? [] : [{ value: row.value, at }];
  });

  // The stalled-cervix +2 stops once labour is over: a postpartum card exists (Android) or, since 2026-12-29 when the
  // save writes no card, the delivery is saved.
  const labourOver = encounterRepo.isStage3Started(visitUuid, on) || obsRepo.hasStage3ObsForVisit(visitUuid, on);
  const text = formatVisitRisk(computeVisitRisk(latest, cervix, labourOver, now));
  visitAttributeWrites.rewriteVisitAttribute(visitUuid, VISIT_RISK, text, on);
  return text;
}

// Android sets `obs.creator` only on the Oxytocin / IV JSON and on notes (PartogramDataCaptureActivity
// 1211, ObsDTO.toObs); value, "No" and medicine rows leave it NULL. `creatoruuid` is always set.
const CREATOR_CONCEPTS = new Set<ConceptKey>([
  FIELD_CONCEPT_KEY[FIELD_ID.OXYTOCIN],
  FIELD_CONCEPT_KEY[FIELD_ID.IV_FLUIDS],
  FIELD_CONCEPT_KEY[FIELD_ID.ASSESSMENT],
  FIELD_CONCEPT_KEY[FIELD_ID.PLAN],
]);
const hasAndroidCreator = (draft: ObsDraft) =>
  CREATOR_CONCEPTS.has(draft.conceptKey as ConceptKey) && !isNoResponse(draft.value);

/**
 * Each medicine and note is saved with the time it was added (Android). Matched to its row by
 * value, since an edited card writes only its new or changed medicines and notes.
 */
function addedAtLookup(input: SaveCardInput): (draft: ObsDraft) => string | undefined {
  const pending: { concept: string; value: string; at: string }[] = [];
  const add = (id: keyof NonNullable<SaveCardInput['addedAt']>, values: readonly string[]) =>
    values.forEach((value, index) => {
      const at = input.addedAt?.[id]?.[index];
      if (at) pending.push({ concept: FIELD_CONCEPT_KEY[id], value: javaTrim(value), at });
    });
  add(FIELD_ID.MEDICINE, (input.card[FIELD_ID.MEDICINE]?.medicines ?? []).map(encodeMedicine));
  add(FIELD_ID.ASSESSMENT, input.notes?.[FIELD_ID.ASSESSMENT] ?? []);
  add(FIELD_ID.PLAN, input.notes?.[FIELD_ID.PLAN] ?? []);
  return (draft) => {
    const index = pending.findIndex((entry) => entry.concept === draft.conceptKey && entry.value === javaTrim(draft.value));
    return index < 0 ? undefined : pending.splice(index, 1)[0].at;
  };
}

/**
 * A card's saved obs that belong to a field, newest first, voided ones left out: what Save and Show read.
 * Doctor-written rows are left out, as Android's `getOBSByEncounterUUID`, so a nurse never rewrites them.
 */
export function readStoredCardObs(encounterUuid: string, on: DbHandle): StoredObs[] {
  return obsRepo.listByEncounterExcludingDoctors(encounterUuid, on).flatMap((row) => {
    const fieldId = row.conceptuuid ? FIELD_BY_CONCEPT.get(row.conceptuuid) : undefined;
    return fieldId && row.voided === VOIDED_NO
      ? [{ uuid: row.uuid, fieldId, value: row.value ?? '', createdAt: row.created_date ?? '' }]
      : [];
  });
}

export interface SaveCardInput {
  visitUuid: string;
  encounterUuid: string;
  card: CardInput;
  notes?: CardNotes;
  /** When each medicine and note was added, in list order; its row takes it as `created_date`. */
  addedAt?: Partial<Record<typeof FIELD_ID.MEDICINE | keyof CardNotes, readonly string[]>>;
  writer: WriterIdentity;
  now: number;
}

/**
 * Saves one card in one transaction (Android `saveObs`): new obs from the package's builders, an
 * edited card's rows rewritten in place as Android, stale rows voided, the card marked for sync, VISIT_RISK refreshed,
 * then, as Android does on every save, the visit marked for sync and marked read.
 */
export function saveCard(input: SaveCardInput, on: DbHandle): { inserted: number; updated: number; voided: number } {
  return transact((tx) => {
    const stored = readStoredCardObs(input.encounterUuid, tx);

    const { insert, update, voidUuids } =
      stored.length > 0
        ? buildEditedCardObs(stored, input.card, input.notes)
        : { insert: buildNewCardObs(input.card, input.notes), update: [], voidUuids: [] };

    const addedAt = addedAtLookup(input);
    obsWrites.recordObsMany(
      insert.map((draft: ObsDraft) => ({
        ...obsRow(input.encounterUuid, draft.conceptKey, draft.value, draft.comment, input.writer),
        creator: hasAndroidCreator(draft) ? input.writer.creatorUuid : null,
        created_date: isNoResponse(draft.value) ? undefined : addedAt(draft),
      })),
      tx,
    );
    const now = utcIsoTimestamp(input.now);
    for (const draft of update) {
      obsRepo.rewriteCardObs(
        draft.uuid,
        {
          value: draft.value,
          comment: draft.comment,
          creator: hasAndroidCreator(draft) ? input.writer.creatorUuid : null,
          creatoruuid: input.writer.creatorUuid,
          created_date: draft.createdAt ?? (isNoResponse(draft.value) ? undefined : addedAt(draft)) ?? now,
        },
        tx,
      );
    }
    // The card was marked missed while its capture screen was open (the next card fell due): the saved data
    // wins, as on Android, which decides "missed" only when it draws the timeline (Kaveri, 2026-11-06, audit M2).
    const missedMarkers =
      insert.length + update.length > 0
        ? obsRepo.listObsUuidsByEncounterAndConcept(input.encounterUuid, obsConcepts.MISSED_ENCOUNTER, tx)
        : [];
    const toVoid = [...voidUuids, ...missedMarkers];
    if (toVoid.length > 0) obsRepo.markVoided(toVoid, tx);
    encounterRepo.markDirty(input.encounterUuid, tx);
    refreshVisitRisk(input.visitUuid, input.now, tx);
    visitRepo.markDirty(input.visitUuid, tx);
    visitAttributeWrites.markVisitRead(input.visitUuid, tx);
    return { inserted: insert.length, updated: update.length, voided: toVoid.length };
  }, on);
}

export type SosResult = { kind: 'created'; encounterUuid: string } | { kind: 'blocked'; reason: SosBlockReason };

/**
 * The visit's newest card. The repository's latest clinical encounter, as Android, except that a saved delivery
 * encounter is skipped: Android always writes a card right after it, the app no longer does (decided 2026-12-29).
 */
function latestCard(visitUuid: string, on: DbHandle) {
  const latest = encounterRepo.findLatestClinicalByVisit(visitUuid, on);
  if (latest?.encounter_type_uuid !== DELIVERY_OUTCOME_STAGE3) return latest;
  return (
    encounterRepo
      .findTimelineByVisit(visitUuid, on)
      .filter((card) => card.encounter_type_uuid && card.encounter_type_uuid !== LCG_SOS)
      .at(-1) ?? null
  );
}

/** Creates an SOS card (`decideSos`): the LCG_SOS encounter and its SOS_STAGE_HOUR label, together. */
export function captureSos(visitUuid: string, writer: WriterIdentity, now: number, on: DbHandle): SosResult {
  return transact((tx) => {
    const latest = latestCard(visitUuid, tx);
    const latestName = latest?.encounter_type_uuid ? encounterTypeName(latest.encounter_type_uuid) : null;
    const latestSos = encounterRepo.findLatestSosByVisit(visitUuid, tx);

    const decision = decideSos(
      {
        visitCompleted: encounterRepo.findVisitCompleteUuid(visitUuid, tx) !== null,
        isVisitHolder: visitRepo.hasProviderAccess(visitUuid, writer.providerUuid, tx),
        decisionPending: visitAttributeRepo.findValue(visitUuid, DECISION_PENDING, tx) === DECISION_PENDING_SET,
        latestCard:
          latest && latestName
            ? { name: latestName, providerUuid: latest.provider_uuid, privacyNoticeValue: latest.privacynotice_value }
            : null,
        latestSosLabel: latestSos ? obsRepo.getSosStageHourValue(latestSos.uuid, tx) : null,
      },
      now,
    );
    if (decision.kind === 'blocked') return decision;

    const encounterUuid = newUuid();
    encounterRepo.insertSos(
      {
        uuid: encounterUuid,
        visituuid: visitUuid,
        encounter_time: decision.encounterTime,
        provider_uuid: decision.providerUuid,
        privacynotice_value: decision.privacyNoticeValue,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      },
      tx,
    );
    obsWrites.recordObs(
      {
        encounteruuid: encounterUuid,
        conceptuuid: obsConcepts.SOS_STAGE_HOUR,
        value: decision.label,
        comment: null,
        creator: writer.creatorUuid,
        creatoruuid: writer.creatorUuid,
      },
      tx,
    );
    return { kind: 'created', encounterUuid };
  }, on);
}

/**
 * Sets Decision Pending as Android's `VisitsDAO.updateVisitDecisionPendingFlag` (646-657): nothing when it already has
 * the value, an UPDATE of the existing row only (never a new row; 2026-12-11 QA, as the Stage 3 save), and the visit
 * needs a sync only when a row changed.
 */
function updateDecisionPending(visitUuid: string, value: string, on: DbHandle): void {
  if (visitAttributeRepo.findValue(visitUuid, DECISION_PENDING, on) === value) return;
  visitAttributeWrites.updateVisitAttribute(visitUuid, DECISION_PENDING, value, on);
}

/**
 * How Android writes an outcome's obs (2026-12-11 QA, L-4): the Refer to other Hospital rows through `insertObsToDb`
 * (creator NULL, comment NULL; `ReferTypeHelper.createObs` sets only the creator uuid), every other outcome through
 * `insert_Obs` (creator set, comment ""; ObsDAO 696-715). No reader uses either column of these rows: the comment holds an
 * alert code only on coded card obs (DB_CONVENTIONS), and ownership reads `creatoruuid`.
 */
type OutcomeObsWriter = 'insertObsToDb' | 'insertObs';

const outcomeObsRow = (
  encounterUuid: string,
  o: Stage2OutcomeObs,
  via: OutcomeObsWriter,
  writer: WriterIdentity,
) =>
  via === 'insertObsToDb'
    ? { ...obsRow(encounterUuid, o.conceptKey, o.value, null, writer), creator: null }
    : obsRow(encounterUuid, o.conceptKey, o.value, '', writer);

/**
 * Completes a visit (Android `VisitCompletionHelper.insertVisitCompleteEncounter` + the outcome obs), shared by
 * End Stage 1 and 2, in the caller's transaction: a new VISIT_COMPLETE encounter and its obs under that same
 * uuid, the visit's end date, marked read, Decision Pending "false". False when the visit is already complete:
 * nothing is written (Android can write a second one; and the obs must never be orphaned by the encounter
 * dedupe, which would keep the old uuid; Kaveri, 2026-11-06).
 */
function completeVisit(
  visitUuid: string,
  completion: { visitCompleteTime: string; obs: readonly Stage2OutcomeObs[] },
  via: OutcomeObsWriter,
  writer: WriterIdentity,
  now: number,
  tx: DbHandle,
): boolean {
  if (encounterRepo.findVisitCompleteUuid(visitUuid, tx)) return false;
  const uuid = newUuid();
  // The VISIT_COMPLETE encounter gets the write time in modified_date; Android leaves it empty.
  // The outcome obs keep created_date: the sync push sends it as obsDatetime and DB_CONVENTIONS section 9 relies on it (point 30).
  encounterRepo.insertVisitComplete(
    {
      uuid,
      visitUuid,
      providerUuid: writer.providerUuid,
      encounterTime: completion.visitCompleteTime,
    },
    tx,
  );
  obsWrites.recordObsMany(completion.obs.map((o) => outcomeObsRow(uuid, o, via, writer)), tx);
  visitRepo.closeVisit(visitUuid, localIsoTimestamp(now), tx);
  visitAttributeWrites.markVisitRead(visitUuid, tx);
  updateDecisionPending(visitUuid, DECISION_PENDING_CLEARED, tx);
  return true;
}

export type EndStageResult<D> = D | { kind: 'alreadyCompleted' };

/** End Stage 1's result; `stage2AlreadyStarted`: Move to Stage 2 found Stage 2's first card and wrote nothing. */
export type EndStage1Result = EndStageResult<EndStage1Decision> | { kind: 'stage2AlreadyStarted' };

const viaFor = (referOtherHospital: boolean): OutcomeObsWriter => (referOtherHospital ? 'insertObsToDb' : 'insertObs');

/** Writes one End Stage 1 choice (`decideEndStage1`): Stage 2's first card, or the visit's completion. */
export function endStage1(
  visitUuid: string,
  outcome: Stage1OutcomeId,
  details: OutcomeDetails,
  writer: WriterIdentity,
  now: number,
  on: DbHandle,
): EndStage1Result {
  const decision = decideEndStage1(outcome, details, now);
  if (decision.kind === 'reasonRequired') return decision;

  return transact((tx): EndStage1Result => {
    if (decision.kind === 'startStage2') {
      const { start } = decision;
      // 2026-12-11 QA (L-2): guarded here too, not only in the view model: a completed visit gets no Stage 2 card, and a
      // second call (double tap, a stale screen) does not write a second first card and marker.
      if (encounterRepo.findVisitCompleteUuid(visitUuid, tx)) return { kind: 'alreadyCompleted' };
      const stage2Type = encounterTypeUuid(start.card.name);
      if (stage2Type && encounterRepo.findUuidByVisitAndType(visitUuid, stage2Type, tx)) return { kind: 'stage2AlreadyStarted' };
      writeCard(
        {
          visitUuid,
          cardName: start.card.name,
          encounterTime: start.encounterTime,
          privacyNoticeValue: start.privacyNoticeValue,
          marker: start.marker,
        },
        writer,
        tx,
      );
      updateDecisionPending(visitUuid, start.decisionPending, tx);
      return decision;
    }
    const via = viaFor(outcome === STAGE1_OUTCOME.REFER_OTHER_HOSPITAL);
    return completeVisit(visitUuid, decision, via, writer, now, tx) ? decision : { kind: 'alreadyCompleted' };
  }, on);
}

/**
 * Writes one End Stage 2 choice (`decideEndStage2`): a referral, Mother Death or "Other" completes the visit as
 * End Stage 1. "Stage-3 & Early Postpartum" writes nothing here: it returns `openDeliveryForm` and the Timeline opens the
 * delivery form, whose save (features/delivery-details) writes the delivery and the first postpartum card.
 */
export function endStage2(
  visitUuid: string,
  outcome: Stage2OutcomeId,
  details: EndStage2Details,
  writer: WriterIdentity,
  now: number,
  on: DbHandle,
): EndStageResult<EndStage2Decision> {
  const decision = decideEndStage2(outcome, details, now);
  if (decision.kind !== 'completeVisit') return decision;
  return transact(
    (tx): EndStageResult<EndStage2Decision> =>
      completeVisit(visitUuid, decision, viaFor(outcome === STAGE2_OUTCOME.REFER_OTHER_HOSPITAL), writer, now, tx)
        ? decision
        : { kind: 'alreadyCompleted' },
    on,
  );
}
