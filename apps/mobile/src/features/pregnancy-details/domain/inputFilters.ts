/**
 * Keystroke filters: each drops every character the legacy box refused (its
 * `android:digits`). Length limits stay on the input's `maxLength`.
 */

/** Hospital ID and bed number: A-Z, a-z and 0-9 only. */
export function keepAlphanumeric(text: string): string {
  return text.replace(/[^A-Za-z0-9]/g, '');
}

/** Births and abortions: 0-9 only. */
export function keepDigits(text: string): string {
  return text.replace(/[^0-9]/g, '');
}

/** Other risk factors: letters, digits, comma, full stop, space and hyphen. */
export function keepOtherRiskCharacters(text: string): string {
  return text.replace(/[^A-Za-z0-9,. -]/g, '');
}
