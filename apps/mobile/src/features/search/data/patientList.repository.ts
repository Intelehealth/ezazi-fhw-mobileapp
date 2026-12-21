import type { Patient } from '@/core/db/schema';
import { i18n } from '@/core/i18n';
import { ageFrom } from '@/core/utils/age';
import { joinParts } from '@/core/utils/joinParts';

import type { PatientListItem } from '../domain/searchPatient.types';

/**
 * The read seam for the Search Patient cards. A PURE MAPPER: one tbl_patient
 * row in, one card out, no database handle. The live reads are in
 * stores/useSearchPatientLists.ts.
 */

/** One tbl_patient row as a card: display strings, plus the raw values search reads. */
export function toPatientListItem(row: Patient, phone: string | null = null): PatientListItem {
  // The same two strings the profile screens show, so one patient reads the
  // same way on a card and on the profile (PatientDetailScreen.tsx:87-90).
  const idText = row.openmrs_id
    ? i18n.t('patientDetail.patientId', { id: row.openmrs_id })
    : i18n.t('patientDetail.patientIdUnavailable');

  // A date dayjs cannot read gives '', and joinParts drops the empty part.
  // THE BED PLUGS IN HERE later, as a third part (TODO file).
  const age = ageFrom(row.date_of_birth ?? '');

  return {
    uuid: row.uuid,
    name: joinParts([row.first_name, row.middle_name, row.last_name], ' '),
    meta: joinParts([idText, age === '' ? null : i18n.t('patientSearch.ageYears', { age })], ' · '),
    search: {
      firstName: row.first_name ?? '',
      middleName: row.middle_name ?? '',
      lastName: row.last_name ?? '',
      openmrsId: row.openmrs_id ?? '',
      // From the patient attribute table, never tbl_patient.phone_number.
      phone,
    },
  };
}
