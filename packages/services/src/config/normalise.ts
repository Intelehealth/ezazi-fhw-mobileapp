import { isFormScreen, isHideable, isLockedMandatory, LANGUAGE_KEY_PATTERN, listFields, type PublishedConfig } from '@ezazi/schemas';
import type { ConfigIssue } from './issues';

type Json = unknown;

function isPlainObject(value: Json): value is Record<string, Json> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Before validation: drops label keys that are not language codes (`invalidLabelKey`), so one bad
 * label never rejects the whole document. Works on the merged JSON in place.
 */
export function dropInvalidLabelKeys(value: Json, path: string, issues: ConfigIssue[]): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => dropInvalidLabelKeys(entry, `${path}[${index}]`, issues));
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, child] of Object.entries(value)) {
    const childPath = path ? `${path}.${key}` : key;
    if (key === 'label' && isPlainObject(child)) {
      for (const language of Object.keys(child)) {
        if (!LANGUAGE_KEY_PATTERN.test(language)) {
          delete child[language];
          issues.push({ kind: 'invalidLabelKey', path: `${childPath}.${language}` });
        }
      }
    } else {
      dropInvalidLabelKeys(child, childPath, issues);
    }
  }
}

/**
 * A form-screen field or section the admin may not hide stays shown (`notHideable`): hiding First
 * Name or the address section would leave a record the app can't save. Runs before
 * `hiddenIsNotMandatory`, so a field kept shown keeps its mandatory flag.
 */
function keepNotHideableShown(document: PublishedConfig, issues: ConfigIssue[]): void {
  for (const screen of ['registration', 'visitDetails'] as const) {
    for (const section of document.screens[screen].sections) {
      if (section.isEnabled) continue;
      section.isEnabled = true;
      issues.push({ kind: 'normalised', path: `${screen}.${section.key}`, reason: 'notHideable' });
    }
  }
  for (const { path, field } of listFields(document)) {
    if (field.isEnabled || !isFormScreen(path.slice(0, path.indexOf('.'))) || isHideable(path)) continue;
    field.isEnabled = true;
    issues.push({ kind: 'normalised', path, reason: 'notHideable' });
  }
}

/**
 * A locked-mandatory field made optional is made mandatory again (`lockedMandatory`). Runs after
 * `keepNotHideableShown`, so these fields are always shown by now.
 */
function keepLockedMandatory(document: PublishedConfig, issues: ConfigIssue[]): void {
  for (const { path, field } of listFields(document)) {
    if (field.isMandatory || !isLockedMandatory(path)) continue;
    field.isMandatory = true;
    issues.push({ kind: 'normalised', path, reason: 'lockedMandatory' });
  }
}

/** A hidden field or address level is never mandatory (`normalised`). */
function hiddenIsNotMandatory(document: PublishedConfig, issues: ConfigIssue[]): void {
  const normalise = (entry: { isEnabled: boolean; isMandatory: boolean }, path: string) => {
    if (entry.isEnabled || !entry.isMandatory) return;
    entry.isMandatory = false;
    issues.push({ kind: 'normalised', path, reason: 'hiddenNotMandatory' });
  };
  for (const { path, field } of listFields(document)) normalise(field, path);
  for (const section of document.screens.registration.sections) {
    for (const level of section.addressHierarchy?.levels ?? []) {
      normalise(level, `screens.registration.${section.key}.addressHierarchy[${level.key}]`);
    }
  }
}

/** Keeps the first of entries with the same identity in a list replaced whole (`duplicateEntry`). */
function dropDuplicates<T>(list: T[], identity: (entry: T) => string, path: string, issues: ConfigIssue[]): T[] {
  const seen = new Set<string>();
  return list.filter((entry) => {
    const id = identity(entry);
    if (!seen.has(id)) {
      seen.add(id);
      return true;
    }
    issues.push({ kind: 'duplicateEntry', path: `${path}[${id}]` });
    return false;
  });
}

/**
 * After validation, before the rules: makes a valid document consistent instead of rejecting it
 * for a combination that has one safe reading. Mutates the freshly parsed document.
 */
export function normaliseDocument(document: PublishedConfig, issues: ConfigIssue[]): void {
  keepNotHideableShown(document, issues);
  keepLockedMandatory(document, issues);
  hiddenIsNotMandatory(document, issues);
  document.locale.languages = dropDuplicates(document.locale.languages, (language) => language.code, 'locale.languages', issues);
  document.masterData.medicines = dropDuplicates(
    document.masterData.medicines,
    (medicine) => [medicine.name, medicine.form, medicine.strength, medicine.route].join('|'),
    'masterData.medicines',
    issues,
  );
}
