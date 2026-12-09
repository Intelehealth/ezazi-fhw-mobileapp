export type SearchPatientTab = 'OngoingVisits' | 'AllPatients';

export type ObservationPillKind = 'due' | 'missed' | 'next';

/** Raw values the search matches against. The phone comes from the patient attribute table. */
export interface PatientSearchFields {
  firstName: string;
  middleName: string;
  lastName: string;
  openmrsId: string;
  phone?: string | null;
}

/** One card, as display strings. Optional fields are set by logic not built yet (TODO file). */
export interface PatientListItem {
  uuid: string;
  name: string;
  meta: string;
  statusLine?: string;
  pill?: ObservationPillKind;
  dueLine?: string;
  search: PatientSearchFields;
}
