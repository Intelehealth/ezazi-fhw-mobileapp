import { ENCOUNTER_ADMISSION } from '@/core/db/constants/encounter';
import { VISIT_READ_STATUS_VALUE, VISIT_SPECIALITY_OBGYN } from '@/core/db/constants/literals';
import {
  DECISION_PENDING,
  VISIT_DR_SPECIALITY,
  VISIT_HOLDER,
  VISIT_READ_STATUS,
  VISIT_TELEMEDICINE,
} from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, visitAttributeRepo, visitRepo } from '@/core/db/repositories';
import type { AdmissionConcept } from '@/core/db/repositories/obs';
import { transact, type DbHandle } from '@/core/db/tx';
import { newUuid } from '@/core/db/uuid';
import { utcIsoTimestamp } from '@/core/utils/datetime';

/**
 * The Admission save: legacy `AdmissionWriter.write` without the first labour
 * card. One transaction. Visit and encounter are written dirty, so their
 * children need no `markDirty` (as `patientWrites.ts`).
 */

// A private constant, as the legacy has it (AdmissionWriter.kt:22).
const DECISION_PENDING_FALSE = 'false';

export interface RecordAdmissionInput {
  patientUuid: string;
  /** The signed-in provider: visit creator and holder, encounter provider, obs creator. */
  providerUuid: string;
  /** The setup location from secure storage, written on a new visit. */
  locationUuid: string;
  /** Concept → stored value, blanks already dropped. Written as given. */
  values: Partial<Record<AdmissionConcept, string>>;
}

/** The visit row (`AdmissionWriter.kt:54-68`). End date, voided and the flags keep their defaults. */
function createVisit(
  visitUuid: string,
  input: RecordAdmissionInput,
  now: string,
  tx: DbHandle,
): void {
  visitRepo.create(
    {
      uuid: visitUuid,
      patientuuid: input.patientUuid,
      startdate: now, // UTC, like the legacy UTC_FORMAT (AdmissionWriter.kt:37).
      visit_type_uuid: VISIT_TELEMEDICINE,
      locationuuid: input.locationUuid,
      creator: input.providerUuid,
    },
    tx,
  );
}

/** The four in legacy order (`AdmissionWriter.kt:76-81`). `insertLocal` takes (visit, TYPE, value). */
function writeVisitAttributes(visitUuid: string, providerUuid: string, tx: DbHandle): void {
  visitAttributeRepo.insertLocal(visitUuid, VISIT_DR_SPECIALITY, VISIT_SPECIALITY_OBGYN, tx);
  visitAttributeRepo.insertLocal(visitUuid, VISIT_HOLDER, providerUuid, tx);
  visitAttributeRepo.insertLocal(visitUuid, VISIT_READ_STATUS, VISIT_READ_STATUS_VALUE, tx);
  visitAttributeRepo.insertLocal(visitUuid, DECISION_PENDING, DECISION_PENDING_FALSE, tx);
}

/**
 * Reuses the visit's live Admission encounter or mints one (`AdmissionWriter.kt:101-102`).
 * The write re-stamps its time and provider, as the legacy update did. Returns its uuid.
 */
function writeAdmissionEncounter(
  visitUuid: string,
  providerUuid: string,
  now: string,
  tx: DbHandle,
): string {
  const encounterUuid =
    encounterRepo.findUuidByVisitAndType(visitUuid, ENCOUNTER_ADMISSION, tx) ?? newUuid();
  encounterRepo.insertAdmission(
    { uuid: encounterUuid, visitUuid, providerUuid, encounterTime: now },
    tx,
  );
  return encounterUuid;
}

/**
 * Returns the visit uuid, as the legacy does. A patient with an open visit
 * keeps it and gets no second one (`AdmissionWriter.kt:34-44`).
 */
export function recordAdmission(input: RecordAdmissionInput, on?: DbHandle): string {
  return transact((tx) => {
    const now = utcIsoTimestamp();
    const openVisitUuid = visitRepo.findActiveVisitUuid(input.patientUuid, tx);
    const visitUuid = openVisitUuid ?? newUuid();

    // An open visit keeps its row and attributes (AdmissionWriter.kt:41-44).
    if (openVisitUuid === null) {
      createVisit(visitUuid, input, now, tx);
      writeVisitAttributes(visitUuid, input.providerUuid, tx);
    }

    const encounterUuid = writeAdmissionEncounter(visitUuid, input.providerUuid, now, tx);
    obsRepo.writeAdmissionValues(
      {
        encounterUuid,
        creator: input.providerUuid,
        creatorUuid: input.providerUuid,
        values: input.values,
      },
      tx,
    );
    return visitUuid;
  }, on);
}
