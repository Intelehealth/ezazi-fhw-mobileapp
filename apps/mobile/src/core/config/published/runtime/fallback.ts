import type { RangeProfileId } from '@ezazi/clinical-rules';
import type { FieldConfig, PublishedConfig } from '@ezazi/schemas';
import { resolveConfig, resolveFallbackConfig, type ResolvedConfig, type ResolveResult } from '@ezazi/services';
import { clientConfig, type ClientConfig } from '@/core/config/clients';
import fallbackDocument from './default.json';

/**
 * The per-country values of the fallback, from the build's client profile, so a country's calling
 * code and lengths live in one place: mobile numbers (calling code, digits, exact length) and the
 * postal code (digits, exact length). Pure: returns a copy.
 */
export function withClientValues(document: unknown, client: ClientConfig): PublishedConfig {
  const copy = structuredClone(document) as PublishedConfig;
  const field = (section: string, key: string): FieldConfig | undefined =>
    copy.screens.registration.sections.find((entry) => entry.key === section)?.fields.find((entry) => entry.key === key);
  const digits = (length: number) => ({ inputType: 'Number' as const, minLength: length, maxLength: length });
  for (const key of ['mobileNumber', 'alternateMobileNumber']) {
    const mobile = field('personal', key);
    if (mobile) mobile.validation = { ...mobile.validation, ...digits(client.phone.numberLength), callingCode: client.phone.dialCode };
  }
  const postalCode = field('address', 'postalCode');
  if (postalCode) postalCode.validation = { ...postalCode.validation, ...digits(client.postalCodeLength) };
  return copy;
}

/**
 * The app's built-in config document, used only as a safety net: before the first server document,
 * when one is broken or rejected, and for anything a server document leaves out. `configVersion` 0,
 * no labels; per-country values from the client profile (`withClientValues`). Kept in validated form
 * (a test proves zod changes nothing, for every client), so it isn't validated again on the device
 * at every start (`fallbackIsParsed`).
 */
export const FALLBACK_DOCUMENT: unknown = withClientValues(fallbackDocument, clientConfig);

/**
 * Whether the server's clinical numbers (ranges, alert thresholds, risk score) are used. Off until
 * the clinical team signs off their outer limits: until then such values are logged `notApplied`
 * and each client profile / the Android base apply. Turning it on is a clinical change: record the
 * sign-off (role, date, limits) in CONFIG_CONVENTIONS §4, after the ADR-0004 checklist, before flipping it.
 */
export const APPLY_CLINICAL_OVERRIDES = false;

/** A server document (or null) resolved over the fallback for a range profile. */
export function resolveWithFallback(sent: unknown, profile: RangeProfileId): ResolveResult {
  return resolveConfig(sent, {
    profile,
    fallback: FALLBACK_DOCUMENT,
    fallbackIsParsed: true,
    applyClinicalOverrides: APPLY_CLINICAL_OVERRIDES,
  });
}

/** The fallback alone. Throws only if `default.json` is broken, which the tests rule out. */
export function resolveFallback(profile: RangeProfileId): ResolvedConfig {
  return resolveFallbackConfig(FALLBACK_DOCUMENT, profile, { fallbackIsParsed: true });
}
