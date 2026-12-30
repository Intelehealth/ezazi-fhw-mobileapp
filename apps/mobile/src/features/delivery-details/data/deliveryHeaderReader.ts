import { OBS_GRAVIDA } from '@/core/db/constants/obs';
import { obsRepo, patientRepo, visitRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';

/** The patient the delivery form's header shows: the identity line of the Timeline's header, read for this feature. */
export interface DeliveryHeaderRow {
  patientUuid: string;
  openmrsId: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  /** `yyyy-MM-dd`, or null. */
  dateOfBirth: string | null;
  gravida: string | null;
}

/** The visit's patient, or null when the visit has none. */
export function readDeliveryHeader(visitUuid: string, on: DbHandle): DeliveryHeaderRow | null {
  const patientUuid = visitRepo.findPatientUuidByVisit(visitUuid, on);
  const header = patientUuid ? patientRepo.getPatientHeader(patientUuid, on) : null;
  if (!patientUuid || !header) return null;

  return {
    patientUuid,
    openmrsId: header.openmrs_id,
    firstName: header.first_name,
    middleName: header.middle_name,
    lastName: header.last_name,
    dateOfBirth: patientRepo.getDateOfBirth(patientUuid, on),
    gravida: obsRepo.getAdmissionValues(visitUuid, on)[OBS_GRAVIDA] ?? null,
  };
}
