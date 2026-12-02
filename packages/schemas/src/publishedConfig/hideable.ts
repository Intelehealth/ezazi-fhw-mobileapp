import type { FieldPath } from './paths';

/** The form screens: not clinical, so their fields are not locked by `@ezazi/services`' clinical locks. */
export const FORM_SCREENS = ['setup', 'registration', 'visitDetails'] as const;

export type FormScreenName = (typeof FORM_SCREENS)[number];

/**
 * The only form-screen fields an admin may hide: the Configurability Matrix rows marked
 * "Yes - toggle" or listing "Visibility" (Address Line 2: "number of lines shown"). Every other field
 * and every section of a form screen is always shown; `isMandatory` applies only while a field is
 * shown. The admin panel greys out the show/hide toggle for the rest; the app keeps them shown if a
 * document hides one (`normalised`, reason `notHideable`).
 */
export const HIDEABLE_FIELDS = [
  'setup.location',
  'registration.personal.middleName',
  'registration.address.addressLine2',
  'registration.address.postalCode',
  'visitDetails.hospitalId',
  'visitDetails.bedNumber',
] as const satisfies readonly FieldPath[];

const HIDEABLE: ReadonlySet<string> = new Set(HIDEABLE_FIELDS);
const FORM: ReadonlySet<string> = new Set(FORM_SCREENS);

/** True for a screen whose fields follow `HIDEABLE_FIELDS`. */
export function isFormScreen(screen: string): boolean {
  return FORM.has(screen);
}

/**
 * May this form-screen field or section be hidden? Always false for a section and for a field not in
 * `HIDEABLE_FIELDS`. Clinical screens are not covered here (see `@ezazi/services` clinical locks).
 */
export function isHideable(path: string): boolean {
  return HIDEABLE.has(path);
}
