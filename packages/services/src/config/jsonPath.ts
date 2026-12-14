import { entryId, isKeyedList } from './merge';

type Json = unknown;

export function isPlainObject(value: Json): value is Record<string, Json> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A deep copy of plain JSON: the documents are JSON, and this works the same in Hermes and Node. */
export function copyJson<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

export function valueAt(root: unknown, path: readonly PropertyKey[]): unknown {
  let node = root;
  for (const key of path) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<PropertyKey, unknown>)[key];
  }
  return node;
}

export function setAt(root: unknown, path: readonly PropertyKey[], value: unknown): void {
  const parent = valueAt(root, path.slice(0, -1));
  if (parent !== null && typeof parent === 'object') (parent as Record<PropertyKey, unknown>)[path[path.length - 1]] = value;
}

/**
 * The fallback's value for a place in the merged document. Through a keyed list (fields, sections,
 * inputs, options, rules) the fallback entry is found by its key, never by position. A list the
 * server sends whole (languages, medicines, logos) has no matching fallback entry: undefined.
 */
export function fallbackValueAt(merged: unknown, fallback: unknown, path: readonly PropertyKey[]): unknown {
  let node = merged;
  let original = fallback;
  for (const step of path) {
    if (typeof step === 'number') {
      if (!Array.isArray(node) || !Array.isArray(original) || !isKeyedList(original)) return undefined;
      const id = entryId(node[step]);
      if (id === undefined) return undefined;
      node = node[step];
      original = original.find((entry) => entryId(entry) === id);
    } else {
      if (!isPlainObject(node) || !isPlainObject(original)) return undefined;
      node = node[step as string];
      original = original[step as string];
    }
    if (original === undefined) return undefined;
  }
  return original;
}

