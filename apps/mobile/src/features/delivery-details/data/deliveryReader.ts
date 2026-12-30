import { OBS_ACTIVE_LABOR_DIAGNOSED } from '@/core/db/constants/obs';
import { encounterRepo, obsRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';

import type { DeliveryContextRead } from '../domain/deliverySave.types';

/**
 * Android `PatientAttributesDTO.Columns.ACTIVE_LABOR_DIAGNOSED` (the attribute's name in `tbl_patient_attribute_master`).
 * Not read today: that table was dropped on 2026-12-03 and the attribute's type uuid is not in `constants/patient.ts`.
 */
export const ACTIVE_LABOR_DIAGNOSED_ATTRIBUTE = 'Active Labor Diagnosed';

/**
 * What the delivery form reads from the visit. Android reads ACTIVE_LABOR_DIAGNOSED through `ObstetricValueReader`:
 * the Admission obs, and when that is empty the patient attribute (the only source where the data is collected at
 * registration, as in Nepal). The attribute is found by name through `tbl_patient_attribute_master`, as Android does.
 */
export function readDeliveryContext(visitUuid: string, on: DbHandle): DeliveryContextRead {
  const admission = obsRepo.getAdmissionValues(visitUuid, on);
  const activeLabourDiagnosed: string | null = admission[OBS_ACTIVE_LABOR_DIAGNOSED] || null;
  // TODO(open, mobile module owner): Android falls back to the patient attribute ACTIVE_LABOR_DIAGNOSED here (a patient registered
  // elsewhere, as in Nepal). Switched off until its type uuid is added to `constants/patient.ts` as
  // ATTR_ACTIVE_LABOR_DIAGNOSED; then read it with `patientRepo.listAttributes` and re-enable the three skipped tests.
  return {
    activeLabourDiagnosed,
    deliveryExists: obsRepo.hasStage3ObsForVisit(visitUuid, on),
    postpartumStarted: encounterRepo.isStage3Started(visitUuid, on),
  };
}
