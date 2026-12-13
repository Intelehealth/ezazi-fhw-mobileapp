/**
 * Key renaming for the pull DTOs.
 *
 * The server's field names and ours do not match, and no rule converts one into
 * the other: of the 76 fields across the nine pull lists, 13 are snake_case and
 * many others are run together — `firstname`, `dateofbirth`, `cityvillage`. A generic
 * snake-to-camel converter fixes most of the 13 and silently leaves those, which is
 * worse than leaving all of them alone. So every DTO ships an explicit table
 * and this reads a response row through it.
 *
 * `KeyMap<T>` is the part that earns its keep. It demands one entry per field
 * of `T`, so adding a field to a DTO breaks the build until its source key is
 * supplied. A key can be spelt wrong here, but it cannot go missing.
 */

/**
 * One source key per field of `T` — `{ ourName: 'their_name' }`.
 * A missing entry is a compile error.
 */
export type KeyMap<T> = Record<keyof T, string>;

/**
 * Builds a `T` by reading `source` through `keys`.
 *
 * Only the fields named in `keys` are copied. Anything else in `source` is
 * dropped, which is how the server's `syncd` never reaches a DTO. Keys the
 * server did not send are left off rather than set to `undefined`, so the
 * result says what actually arrived.
 *
 * The return is a cast, not a check: nothing here verifies that a required
 * field was present or that a value is the type its DTO claims.
 */
export function renameKeys<T>(source: Record<string, unknown>, keys: KeyMap<T>): T {
  const result: Record<string, unknown> = {};
  const map = keys as Record<string, string>;

  for (const field of Object.keys(map)) {
    const sourceKey = map[field];
    if (sourceKey in source) result[field] = source[sourceKey];
  }

  return result as T;
}
