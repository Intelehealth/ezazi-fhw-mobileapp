import { joinParts } from '@/core/utils/joinParts';

import type { PatientListItem } from './searchPatient.types';

/**
 * The search rule, in ONE place, used by both tabs. It matches the RAW values on
 * `item.search`, never the display strings: the meta line reads "ID-123", and
 * typing "ID-" should not match every patient.
 */

/** Lower case, trimmed, each run of spaces turned into one. */
function normalise(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** True when any searched field contains the query. Case and extra spaces do not matter. */
export function matchesQuery(item: PatientListItem, query: string): boolean {
  const needle = normalise(query);
  const { firstName, middleName, lastName, openmrsId } = item.search;
  const fields = [
    firstName,
    middleName,
    lastName,
    joinParts([firstName, lastName], ' '),
    joinParts([firstName, middleName, lastName], ' '),
    openmrsId,
    // Nothing fills the phone until it moves into the patient attribute
    // table, so on device this field is empty and changes nothing yet.
    item.search.phone ?? '',
  ];
  return fields.some((field) => field !== '' && normalise(field).includes(needle));
}

/**
 * One tab's rows, filtered by that tab's search text. A blank or space-only
 * query hands the SAME array back, so an untouched list is not rebuilt and
 * the FlatList keeps its rows.
 */
export function filterPatients(items: PatientListItem[], query: string): PatientListItem[] {
  if (normalise(query) === '') return items;
  return items.filter((item) => matchesQuery(item, query));
}
