/**
 * The End Shift searches: plain lower-case "contains" on the trimmed query, over the given
 * fields, as the legacy's. A blank query matches every row.
 */
export function matchesQuery(fields: readonly (string | undefined)[], query: string): boolean {
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return true;
  return fields.some((field) => field !== undefined && field.toLowerCase().includes(wanted));
}
