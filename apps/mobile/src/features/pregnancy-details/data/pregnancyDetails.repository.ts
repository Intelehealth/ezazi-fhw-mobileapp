import { patientRepo, providerRepo } from '@/core/db/repositories';
import type { ProviderSummary } from '@/core/db/repositories/provider';
import { transact, type DbHandle } from '@/core/db/tx';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { useAuthStore } from '@/core/session/auth.store';
import { admissionWrites } from '@/core/useCases';

import { packAdmissionValues } from '../domain/admissionValues';
import type { PregnancyDetailsFormValues } from '../domain/pregnancyDetailsForm.schema';

/**
 * The Pregnancy Details data seam: the doctor list, the date of birth and the
 * save. Screens reach it through `stores/` (eslint). `on` is for tests: without
 * it `transact` falls back to `getDb()`, which cannot load under Node.
 */

/** Doctors at the setup location, for both doctor pickers. No stored location gives `[]`. */
export async function listFacilityDoctors(on?: DbHandle): Promise<ProviderSummary[]> {
  const locationUuid = await secureStorage.get('locationUuid');
  if (!locationUuid) return [];
  return transact((tx) => providerRepo.listDoctorsAtFacility(locationUuid, tx), on);
}

/** The date of birth as stored, or null. Only the parity-vs-age warning reads it. */
export function readDateOfBirth(patientUuid: string, on?: DbHandle): string | null {
  return transact((tx) => patientRepo.getDateOfBirth(patientUuid, tx), on);
}

/**
 * Saves the admission and resolves to the visit uuid. REJECTS on any failure,
 * as `saveRegistration` does; `useAdmissionSave` turns that into a result. No
 * signed-in provider or no setup location is a failure: nothing is written.
 */
export async function saveAdmission(
  patientUuid: string,
  form: PregnancyDetailsFormValues,
  on?: DbHandle,
): Promise<string> {
  const providerUuid = useAuthStore.getState().userUuid;
  const locationUuid = await secureStorage.get('locationUuid');
  if (!providerUuid || !locationUuid) {
    throw new Error('Admission save needs a signed-in provider and a setup location');
  }
  return admissionWrites.recordAdmission(
    { patientUuid, providerUuid, locationUuid, values: packAdmissionValues(form) },
    on,
  );
}
