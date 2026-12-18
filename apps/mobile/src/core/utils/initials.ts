/**
 * "Shravani Manish Lande" → "SL": first and last word only, one word gives one
 * letter, nothing gives ''. `Array.from(part)[0]`, never `part[0]`: a Devanagari
 * or emoji name can carry a surrogate pair, and indexing splits it in half.
 */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter((part) => part !== '');

  if (parts.length === 0) {
    return '';
  }

  const first = Array.from(parts[0])[0] ?? '';

  if (parts.length === 1) {
    return first.toUpperCase();
  }

  const last = Array.from(parts[parts.length - 1])[0] ?? '';

  return (first + last).toUpperCase();
}
