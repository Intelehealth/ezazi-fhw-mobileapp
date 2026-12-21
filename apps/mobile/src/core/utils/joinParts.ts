/** Non-empty parts, trimmed, in the order given. */
export function joinParts(parts: (string | null)[], separator: string): string {
  return parts
    .map((part) => (part ?? '').trim())
    .filter((part) => part !== '')
    .join(separator);
}
