import {
  listFields,
  type FieldValidation,
  type InvariantRule,
  type PublishedConfig,
} from '@ezazi/schemas';
import type { ConfigIssue } from './issues';
import { copyJson, fallbackValueAt, isPlainObject, valueAt } from './jsonPath';

type Step = string | number;

/** Document-level places: a fault here is not one field's, so the document is rejected (ADR-0009). */
const DOCUMENT_LEVEL: ReadonlySet<string> = new Set(['schemaVersion', 'configVersion', 'profile']);

/**
 * The smallest unit to put back for a place the contract says is wrong: the field (or the option, input and
 * limit inside it, which sit in the field), the care-team slot, the section property, a list entry the server
 * sends whole, or one block (`features.chat`, `auth.passwordPolicy`). Null: document-level.
 */
export function unitOf(path: readonly Step[]): Step[] | null {
  const [a, b, c, d, e, f] = path;
  if (path.length === 0 || (typeof a === 'string' && DOCUMENT_LEVEL.has(a))) return null;
  if (path.length === 1) return [a];
  if (a === 'screens') {
    if (path.length === 2) return [a, b];
    if (c === 'fields' && typeof d === 'number') return [a, b, c, d];
    if (c === 'sections' && typeof d === 'number') {
      if (e === 'fields' && typeof f === 'number') return [a, b, c, d, e, f];
      return path.length > 4 ? [a, b, c, d, e] : [a, b, c, d];
    }
    if (b === 'visitDetails' && c === 'careTeam' && d === 'slots' && typeof e === 'number') return [a, b, c, d, e];
    return [a, b, c];
  }
  if ((a === 'masterData' && b === 'medicines') || (a === 'locale' && b === 'languages') || (a === 'branding' && b === 'logos')) {
    return typeof c === 'number' ? [a, b, c] : [a, b];
  }
  return [a, b];
}

/** Highest path first, so removing a list entry never moves one still to be handled. */
function descending(left: readonly Step[], right: readonly Step[]): number {
  for (let i = 0; i < Math.min(left.length, right.length); i += 1) {
    if (left[i] === right[i]) continue;
    return typeof left[i] === 'number' && typeof right[i] === 'number'
      ? (right[i] as number) - (left[i] as number)
      : String(right[i]).localeCompare(String(left[i]));
  }
  return right.length - left.length;
}

/**
 * Puts the unit at `path` back to the fallback's value (found by key through a keyed list); where the fallback has
 * none, a list entry is removed and an object key deleted. Returns false when nothing changed (the unit already
 * equals the fallback, so the fault is not the server's: the caller then rejects).
 */
function revert(merged: unknown, fallback: unknown, path: readonly Step[]): boolean {
  const parent = valueAt(merged, path.slice(0, -1));
  const last = path[path.length - 1];
  if (parent === null || typeof parent !== 'object') return false;
  const before = JSON.stringify((parent as Record<Step, unknown>)[last]);
  const original = fallbackValueAt(merged, fallback, path);
  if (original !== undefined) {
    (parent as Record<Step, unknown>)[last] = copyJson(original);
  } else if (Array.isArray(parent) && typeof last === 'number') {
    parent.splice(last, 1);
  } else if (isPlainObject(parent) && typeof last === 'string') {
    delete parent[last];
  } else return false;
  return JSON.stringify((parent as Record<Step, unknown>)[last]) !== before || original === undefined;
}

/**
 * Field-level tolerance for a shape fault: puts back only the unit each zod issue sits in, logs `dropped`.
 * Returns false when a fault is document-level or can't be put back; the document is then rejected.
 */
export function dropFaultyUnits(
  merged: unknown,
  fallback: unknown,
  issuePaths: readonly (readonly PropertyKey[])[],
  issues: ConfigIssue[],
): boolean {
  const units: Step[][] = [];
  for (const issuePath of issuePaths) {
    const unit = unitOf(issuePath.filter((step): step is Step => typeof step !== 'symbol'));
    if (!unit) return false;
    units.push(unit);
  }
  units.sort(descending);
  const handled: Step[][] = [];
  for (const unit of units) {
    // One inside a unit already put back (or the same one twice): nothing more to do.
    if (handled.some((done) => done.length <= unit.length && done.every((step, i) => step === unit[i]))) continue;
    if (!revert(merged, fallback, unit)) return false;
    handled.push(unit);
    issues.push({ kind: 'dropped', path: unit.join('.'), reason: 'structure' });
  }
  return true;
}

// ── Rule faults on a validated document (ADR-0009) ────────────────────────────────────────────────

const LIMIT_KEYS = ['minDate', 'maxDate', 'minTime', 'maxTime', 'interval'] as const;

interface Located {
  readonly validation?: FieldValidation;
  isEnabled?: boolean;
  isMandatory?: boolean;
}

/** `screens` path → field or input holding a `validation`, by the path the rule checks use. */
function validationHolders(document: PublishedConfig): Map<string, { validation?: FieldValidation }> {
  const map = new Map<string, { validation?: FieldValidation }>();
  for (const { path, field } of listFields(document)) {
    map.set(path, field);
    for (const input of field.inputs ?? []) map.set(`${path}.${input.key}`, input);
  }
  return map;
}

function fieldsByPath(document: PublishedConfig): Map<string, Located> {
  return new Map(listFields(document).map(({ path, field }) => [path, field]));
}

/**
 * Puts back what one broken rule points at, from the app's own parsed fallback, and logs `dropped`:
 * the bounds of a range, the lengths, a date limit that names an unknown field, the language list, the care team,
 * a locked field's flag, one locked option. Returns false for a rule this does not know how to put back.
 */
export function repairRule(
  document: PublishedConfig,
  original: PublishedConfig,
  rule: InvariantRule,
  path: string,
  issues: ConfigIssue[],
): boolean {
  // One line per unit: a hidden locked field breaks two rules at once (shown, mandatory) but is put back once.
  // `lockedFieldHidden` is the cause then (the mandatory flag only followed from hiding), so it is the one reported.
  const log = () => {
    const at = issues.findIndex((issue) => issue.kind === 'dropped' && issue.path === path);
    if (at < 0) issues.push({ kind: 'dropped', path, reason: rule });
    else if (rule === 'lockedFieldHidden') issues[at] = { kind: 'dropped', path, reason: rule };
  };
  const holders = validationHolders(document);
  const originalHolders = validationHolders(original);
  const holder = holders.get(path);
  const was = originalHolders.get(path)?.validation;

  const putBack = (keys: readonly (keyof FieldValidation)[]): boolean => {
    if (!holder) return false;
    const validation = (holder.validation ??= {}) as Record<string, unknown>;
    for (const key of keys) {
      if (was && key in was) validation[key] = copyJson((was as Record<string, unknown>)[key]);
      else delete validation[key];
    }
    if (!was && Object.keys(validation).length === 0) delete holder.validation;
    log();
    return true;
  };

  switch (rule) {
    case 'minNotBelowMax':
      return putBack(['min', 'max']);
    case 'minLengthAboveMaxLength':
      return putBack(['minLength', 'maxLength']);
    case 'unknownDateField':
      return putBack(LIMIT_KEYS);
    case 'oneDefaultLanguage':
      document.locale.languages = copyJson(original.locale.languages);
      log();
      return true;
    case 'careTeamSlots':
      document.screens.visitDetails.careTeam = copyJson(original.screens.visitDetails.careTeam);
      log();
      return true;
    case 'lockedFieldHidden':
    case 'notHideable':
    case 'mandatoryMustBeEnabled':
    case 'lockedMandatory': {
      const now = fieldsByPath(document).get(path);
      const then = fieldsByPath(original).get(path);
      if (!now || !then) return false;
      now.isEnabled = then.isEnabled;
      now.isMandatory = then.isMandatory;
      log();
      return true;
    }
    case 'lockedSectionHidden': {
      const [screen, key] = path.split('.');
      const sectionOf = (doc: PublishedConfig) =>
        ((doc.screens as Record<string, { sections?: { key: string; isEnabled: boolean }[] }>)[screen]?.sections ?? []).find((s) => s.key === key);
      const now = sectionOf(document);
      const then = sectionOf(original);
      if (!now || !then) return false;
      now.isEnabled = then.isEnabled;
      log();
      return true;
    }
    case 'lockedOptionDisabled': {
      const match = /^(.*)\[(.*)\]$/.exec(path);
      if (!match) return false;
      const [, ownerPath, value] = match;
      const optionsOf = (doc: PublishedConfig): { value: string; isEnabled: boolean }[] | undefined => {
        const fields = fieldsByPath(doc);
        const direct = fields.get(ownerPath) as { options?: { value: string; isEnabled: boolean }[] } | undefined;
        if (direct) return direct.options;
        const at = ownerPath.lastIndexOf('.');
        const field = fields.get(ownerPath.slice(0, at)) as
          | { inputs?: { key: string; options?: { value: string; isEnabled: boolean }[] }[] }
          | undefined;
        return field?.inputs?.find((input) => input.key === ownerPath.slice(at + 1))?.options;
      };
      const now = optionsOf(document)?.find((option) => option.value === value);
      const then = optionsOf(original)?.find((option) => option.value === value);
      if (!now || !then) return false;
      now.isEnabled = then.isEnabled;
      log();
      return true;
    }
    default:
      return false;
  }
}
