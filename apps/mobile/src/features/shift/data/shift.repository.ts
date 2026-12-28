import { WARD_LABOR, WARD_POST_NATAL, type Ward } from '@/core/db/constants/literals';
import { OBS_BED_NUMBER } from '@/core/db/constants/obs';
import { obsRepo, patientRepo, providerRepo, visitRepo } from '@/core/db/repositories';
import type { Visit } from '@/core/db/schema';
import { transact, type DbHandle } from '@/core/db/tx';
import { i18n } from '@/core/i18n';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { joinParts } from '@/core/utils/joinParts';

/** One patient on End Shift and in the Confirm dialog. `id` is the visit uuid. */
export interface ShiftPatient {
  id: string;
  name: string;
  openmrsId?: string; // "ID-…", as the profile screens show it
  bed?: string; // End Shift's search only; as Pregnancy Details stored it
}

/** One nurse who can take the patients. `id` is the PROVIDER uuid; `userUuid` the USER uuid. */
export interface ShiftNurse {
  id: string;
  name: string;
  userUuid: string | null;
}

/** First and last name, as the legacy's End Shift lists; null when the patient is missing or voided. */
function toShiftPatient(
  visitUuid: string,
  patientUuid: string | null,
  on: DbHandle,
): ShiftPatient | null {
  const patient = patientUuid ? patientRepo.findByUuid(patientUuid, on) : null;
  if (patient === null) return null;
  return {
    id: visitUuid,
    name: joinParts([patient.first_name, patient.last_name], ' '),
    openmrsId: patient.openmrs_id
      ? i18n.t('patientDetail.patientId', { id: patient.openmrs_id })
      : undefined,
  };
}

/** The visits this nurse holds, as End Shift's cards, in the order given (newest start first). */
export function readHeldPatients(visits: readonly Visit[], on: DbHandle): ShiftPatient[] {
  return visits.flatMap((visit) => {
    const row = toShiftPatient(visit.uuid, visit.patientuuid, on);
    if (row === null) return [];
    // Searched, not drawn: the legacy's End Shift search matches the bed too.
    const bed = obsRepo.getAdmissionValues(visit.uuid, on)[OBS_BED_NUMBER];
    return [bed ? { ...row, bed } : row];
  });
}

/** The picked visits read back by uuid (Transfer Patients To and its Confirm dialog), in order. */
export function readPatientsByVisit(visitUuids: readonly string[], on: DbHandle): ShiftPatient[] {
  return visitUuids.flatMap((visitUuid) => {
    const row = toShiftPatient(visitUuid, visitRepo.findPatientUuidByVisit(visitUuid, on), on);
    return row ? [row] : [];
  });
}

/** The ward left out of the nurse list: the other of Labor and Post Natal, as the legacy's End Shift. */
export function excludedWard(ownWard: string | null): Ward | null {
  if (ownWard === WARD_LABOR) return WARD_POST_NATAL;
  if (ownWard === WARD_POST_NATAL) return WARD_LABOR;
  return null;
}

/**
 * The nurses at this facility who can take the patients, never this nurse (the legacy drops her
 * by user uuid; the provider uuid is checked too). Empty with no setup location or no session.
 */
export async function listTransferNurses(on?: DbHandle): Promise<ShiftNurse[]> {
  const [locationUuid, identity] = await Promise.all([
    secureStorage.get('locationUuid'),
    readWriterIdentity(),
  ]);
  if (!locationUuid || !identity) return [];

  return transact((tx) => {
    const ward = providerRepo.findWardForProvider(identity.providerUuid, tx);
    const nurses = providerRepo.listNursesForWard(
      { facilityLocationUuid: locationUuid, excludeWard: excludedWard(ward) },
      tx,
    );
    return nurses
      .filter((nurse) => nurse.useruuid !== identity.creatorUuid)
      .filter((nurse) => nurse.uuid !== identity.providerUuid)
      .map((nurse) => ({
        id: nurse.uuid,
        name: joinParts([nurse.given_name, nurse.family_name], ' '),
        userUuid: nurse.useruuid,
      }));
  }, on);
}
