import { OBS_ACTIVE_LABOR_DIAGNOSED } from '@/core/db/constants/obs';
import { encounterRepo, obsRepo, patientRepo, visitRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';

import type { DeliveryContextRead } from '../domain/deliverySave.types';

/** Android `PatientAttributesDTO.Columns.ACTIVE_LABOR_DIAGNOSED` (the attribute's name in `tbl_patient_attribute_master`). */
export const ACTIVE_LABOR_DIAGNOSED_ATTRIBUTE = 'Active Labor Diagnosed';

/**
 * What the delivery form reads from the visit. Android reads ACTIVE_LABOR_DIAGNOSED through `ObstetricValueReader`:
 * the Admission obs, and when that is empty the patient attribute (the only source where the data is collected at
 * registration, as in Nepal). The attribute is found by name through `tbl_patient_attribute_master`, as Android does.
 */
export function readDeliveryContext(visitUuid: string, on: DbHandle): DeliveryContextRead {
  const admission = obsRepo.getAdmissionValues(visitUuid, on);
  let activeLabourDiagnosed: string | null = admission[OBS_ACTIVE_LABOR_DIAGNOSED] || null;
  if (!activeLabourDiagnosed) {
    const patientUuid = visitRepo.findPatientUuidByVisit(visitUuid, on);
    const attribute = patientUuid ? patientRepo.getAttributeValue(patientUuid, ACTIVE_LABOR_DIAGNOSED_ATTRIBUTE, on) : null;
    activeLabourDiagnosed = attribute ? attribute : null;
  }
  return {
    activeLabourDiagnosed,
    deliveryExists: obsRepo.hasStage3ObsForVisit(visitUuid, on),
    postpartumStarted: encounterRepo.isStage3Started(visitUuid, on),
  };
}
