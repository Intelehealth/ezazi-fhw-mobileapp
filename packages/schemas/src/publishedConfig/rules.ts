import type { InvariantRule, SchemaIssue } from './issues';
import { isFormScreen, isHideable, isLockedMandatory } from './hideable';
import { FIELD_PATHS, listFields } from './paths';
import type { FieldValidation, PublishedConfig } from './schema';

type Push = (rule: InvariantRule, path: string) => void;

const KNOWN_FIELDS: ReadonlySet<string> = new Set(FIELD_PATHS);

function checkValidation(validation: FieldValidation | undefined, path: string, push: Push): void {
  if (!validation) return;
  const { min, max, minLength, maxLength } = validation;
  // A date, time or interval limit may only point at a field the app has.
  const refs = [validation.minDate?.field, validation.maxDate?.field, validation.minTime?.field, validation.maxTime?.field, validation.interval?.from];
  for (const ref of refs) {
    if (ref !== undefined && !KNOWN_FIELDS.has(ref)) push('unknownDateField', path);
  }
  if (typeof min === 'number' && typeof max === 'number' && min >= max) push('minNotBelowMax', path);
  if (minLength !== undefined && typeof maxLength === 'number' && minLength > maxLength) {
    push('minLengthAboveMaxLength', path);
  }
}

function checkFields(document: PublishedConfig, push: Push): void {
  for (const { path, field } of listFields(document)) {
    if (field.isMandatory && !field.isEnabled) push('mandatoryMustBeEnabled', path);
    if (!field.isEnabled && isFormScreen(path.slice(0, path.indexOf('.'))) && !isHideable(path)) push('notHideable', path);
    if (!field.isMandatory && isLockedMandatory(path)) push('lockedMandatory', path);
    checkValidation(field.validation, path, push);
    for (const input of field.inputs ?? []) checkValidation(input.validation, `${path}.${input.key}`, push);
  }
}

function checkCareTeam(document: PublishedConfig, push: Push): void {
  const { careTeam } = document.screens.visitDetails;
  const path = 'screens.visitDetails.careTeam';
  if (careTeam.slots.length > careTeam.maxSlots) push('careTeamSlots', path);
  const keys = careTeam.slots.map((slot) => slot.key);
  if (new Set(keys).size !== keys.length) push('careTeamSlots', `${path}.slots`);
}

/**
 * The structural rules a whole document must keep, with no clinical knowledge: mandatory implies enabled, only the fields in `HIDEABLE_FIELDS` hidden on a form screen, min below max, lengths in order, one default language,
 * care-team slots exist. Any issue returned rejects the document. The backend can run the same
 * check before publishing. Locked clinical fields are checked by `@ezazi/services`.
 */
export function checkDocumentRules(document: PublishedConfig): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  const push: Push = (rule, path) => issues.push({ kind: 'invariant', rule, path });

  if (document.locale.languages.filter((language) => language.isDefault).length !== 1) {
    push('oneDefaultLanguage', 'locale.languages');
  }
  checkFields(document, push);
  for (const screen of ['registration', 'visitDetails'] as const) {
    for (const section of document.screens[screen].sections) {
      if (!section.isEnabled) push('notHideable', `${screen}.${section.key}`);
    }
  }
  for (const section of document.screens.registration.sections) {
    for (const level of section.addressHierarchy?.levels ?? []) {
      if (level.isMandatory && !level.isEnabled) {
        push('mandatoryMustBeEnabled', `screens.registration.${section.key}.addressHierarchy[${level.key}]`);
      }
    }
  }
  checkCareTeam(document, push);
  return issues;
}
