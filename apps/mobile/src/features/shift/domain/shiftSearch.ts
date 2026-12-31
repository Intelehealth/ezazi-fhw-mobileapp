/**
 * The End Shift searches, as the legacy's: the given fields joined with spaces
 * (PatientMultiChoiceAdapter.java:31-35), then a plain lower-case "contains" on the trimmed
 * query (SearchableAdapter.java:50-52), so a query may span fields. A blank query matches
 * every row.
 */
export function matchesQuery(fields: readonly (string | undefined)[], query: string): boolean {
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return true;
  return fields
    .filter((field) => field !== undefined)
    .join(' ')
    .toLowerCase()
    .includes(wanted);
}
