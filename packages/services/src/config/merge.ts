import { isFormScreen, publishedConfigSchema } from '@ezazi/schemas';
import type { ConfigIssue } from './issues';

type Json = unknown;

function isPlainObject(value: Json): value is Record<string, Json> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** An entry's identity in a keyed list: fields, sections, inputs, rules use `key`; options use `value`. */
export function entryId(entry: Json): string | undefined {
  if (!isPlainObject(entry)) return undefined;
  if (typeof entry.key === 'string') return entry.key;
  if (typeof entry.value === 'string') return entry.value;
  return undefined;
}

export function isKeyedList(list: readonly Json[]): boolean {
  return list.length > 0 && list.every((entry) => entryId(entry) !== undefined);
}

function mergeKeyedList(bundled: readonly Json[], sent: readonly Json[], path: string, issues: ConfigIssue[]): Json[] {
  const known = new Set(bundled.map(entryId));
  const sentById = new Map<string, Json>();
  for (const entry of sent) {
    const id = entryId(entry);
    if (id === undefined || !known.has(id)) {
      issues.push({ kind: 'unknownEntry', path: `${path}[${id ?? '?'}]` });
    } else if (sentById.has(id)) {
      issues.push({ kind: 'duplicateEntry', path: `${path}[${id}]` });
    } else {
      sentById.set(id, entry);
    }
  }
  return bundled.map((entry) => {
    const id = entryId(entry) as string;
    const merged = mergeDocuments(entry, sentById.get(id), `${path}[${id}]`, issues);
    // An entry keeps the identity the app knows it by: a sent `key` / `value` can't rename it (or break the lookup
    // the field-level fallback relies on).
    if (isPlainObject(merged) && isPlainObject(entry)) {
      const identity = typeof entry.key === 'string' ? 'key' : 'value';
      merged[identity] = entry[identity];
    }
    return merged;
  });
}

/** `screens.<form screen>.….validation`: Setup, Registration, Visit Details (not the clinical screens). */
function isFormScreenValidation(path: string): boolean {
  const screen = /^screens\.([^.[]+)[.[]/.exec(path)?.[1];
  return path.endsWith('.validation') && screen !== undefined && isFormScreen(screen);
}

/**
 * Rule by rule, the server wins: a rule it sends replaces the fallback's, a rule it doesn't send keeps
 * the fallback's. One exception on a form screen: when the server sends one length bound and the
 * fallback's other bound contradicts it (fallback minLength 10, server maxLength 8), the fallback's
 * bound is dropped, so the server's rule applies instead of the whole document being rejected.
 */
function dropContradictedBound(merged: Record<string, Json>, sent: Record<string, Json>, path: string): void {
  if (!isFormScreenValidation(path)) return;
  const { minLength, maxLength } = merged;
  if (typeof minLength !== 'number' || typeof maxLength !== 'number' || minLength <= maxLength) return;
  if ('maxLength' in sent && !('minLength' in sent)) delete merged.minLength;
  else if ('minLength' in sent && !('maxLength' in sent)) delete merged.maxLength;
}

/** Objects whose keys are all known to the app: a key here that the fallback lacks is logged. */
const CLOSED_OBJECTS: ReadonlySet<string> = new Set(['', 'features', 'screens']);

/**
 * Lays a server document over the bundled one: a missing key keeps the bundled value. Keyed
 * lists merge entry by entry in bundled order; an entry the app has no code for is dropped.
 * Any other list is replaced whole. The result is validated afterwards, never trusted.
 */
export function mergeDocuments(bundled: Json, sent: Json, path: string, issues: ConfigIssue[]): Json {
  if (sent === undefined) return bundled;
  if (isPlainObject(bundled) && isPlainObject(sent)) {
    const merged: Record<string, Json> = { ...bundled };
    for (const [key, value] of Object.entries(sent)) {
      const childPath = path ? `${path}.${key}` : key;
      // A whole screen, feature or top-level section this app has no code for: dropped by the schema.
      // An optional top-level key of the contract (`themeConfig`, `publishedAt`) is known even when the fallback has none.
      const has = (object: object) => Object.prototype.hasOwnProperty.call(object, key);
      const known = has(bundled) || (path === '' && has(publishedConfigSchema.shape));
      if (CLOSED_OBJECTS.has(path) && !known) issues.push({ kind: 'unknownEntry', path: childPath });
      merged[key] = mergeDocuments(bundled[key], value, childPath, issues);
    }
    dropContradictedBound(merged, sent, path);
    return merged;
  }
  if (Array.isArray(bundled) && Array.isArray(sent) && isKeyedList(bundled)) {
    return mergeKeyedList(bundled, sent, path, issues);
  }
  return sent;
}
