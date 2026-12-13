/**
 * Stored admission values, byte for byte as the legacy writes them
 * (ObstetricValueFormats.kt, AdmissionValues.kt). The server and the legacy
 * app read these exact strings, so never change a format here.
 */

/** Between a doctor's id and name: `useruuid@#@given family`. */
export const DOCTOR_SEPARATOR = '@#@';

/** Secondary doctor's first row (id, then name half). `NA` is also the blank bed. */
export const NOT_APPLICABLE = 'NA';
export const NOT_APPLICABLE_FULL_TEXT = 'Not Applicable';

export const MEMBRANE_OPTION_KNOWN = 'Known';
export const MEMBRANE_OPTION_UNKNOWN = 'Unknown';
export const MEMBRANE_OPTION_INTACT = 'Intact';

/** The ruptured-membrane choices, in screen order (arrays_ezazi.xml:307-311). */
export const MEMBRANE_OPTIONS = [
  MEMBRANE_OPTION_KNOWN,
  MEMBRANE_OPTION_UNKNOWN,
  MEMBRANE_OPTION_INTACT,
] as const;

/** What Unknown and Intact store. Known stores its date and time. */
export const MEMBRANE_UNKNOWN = 'U';
export const MEMBRANE_INTACT = 'I';

export const ONSET_SPONTANEOUS = 'Spontaneous';
export const ONSET_INDUCED = 'Induced';

/** Comma, no space. */
export function formatParity(births: string, abortions: string): string {
  return `${births},${abortions}`;
}

/** One space between; the stored time brings its own trailing space. */
export function formatTimestamp(date: string, time: string): string {
  return `${date} ${time}`;
}

/** Case-sensitive, and Known is the else branch, as the legacy. */
export function formatMembraneRuptured(choice: string, date: string, time: string): string {
  if (choice === MEMBRANE_OPTION_UNKNOWN) return MEMBRANE_UNKNOWN;
  if (choice === MEMBRANE_OPTION_INTACT) return MEMBRANE_INTACT;
  return formatTimestamp(date, time);
}

/** `useruuid@#@given family`; the secondary's Not Applicable is `NA@#@Not Applicable`. */
export function formatDoctor(uuid: string, name: string): string {
  return `${uuid}${DOCTOR_SEPARATOR}${name}`;
}

/** Exactly '' becomes `NA` (Kotlin `ifEmpty`). The box takes no spaces. */
export function formatBedNumber(value: string): string {
  return value === '' ? NOT_APPLICABLE : value;
}

/** Kotlin's `toIntOrNull() ?: 0` (the legacy `parseSafe`): not a whole number is 0. */
export function parseCount(value: string): number {
  return /^[+-]?\d+$/.test(value) ? Number(value) : 0;
}

/** Births + abortions + this pregnancy, as the text shown and stored. */
export function computeGravida(births: string, abortions: string): string {
  return String(parseCount(births) + parseCount(abortions) + 1);
}
