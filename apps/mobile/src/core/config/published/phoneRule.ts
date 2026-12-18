import { useContext, useState } from 'react';
import type { ResolvedConfig } from '@ezazi/services';
import { PinnedConfigContext } from './PinnedConfig';
import { usePublishedConfigStore } from './runtime/configStore';

/** The deployment's phone number rule: one per country, the same for every phone field. */
export interface PhoneRule {
  /** With the leading '+', e.g. '+977'. Send it to an API without the '+'. */
  readonly callingCode: string;
  /** Digits of the national number, without the calling code. */
  readonly minLength: number;
  readonly maxLength: number;
}

/** The longest national number any country uses (ITU E.164 allows 15 digits with the calling code). */
const MAX_PHONE_DIGITS = 15;

/**
 * Pure: the phone rule from config. It is the Registration mobile-number rule: the server's when it
 * sends one, else the fallback's, which comes from the build's client profile (calling code, length).
 */
export function phoneRuleOf(config: ResolvedConfig): PhoneRule {
  const validation = config.fields['registration.personal.mobileNumber'].validation ?? {};
  const maxLength = typeof validation.maxLength === 'number' ? validation.maxLength : (validation.minLength ?? MAX_PHONE_DIGITS);
  return {
    callingCode: validation.callingCode ?? '',
    minLength: Math.min(validation.minLength ?? 1, maxLength),
    maxLength,
  };
}

/** Digits only, within the rule's length. */
export function isPhoneNumber(value: string, rule: PhoneRule): boolean {
  return new RegExp(`^\\d{${rule.minLength},${rule.maxLength}}$`).test(value);
}

/** The phone rule for a screen, pinned when it opens (a new config never changes it mid-entry). */
export function usePhoneRule(): PhoneRule {
  const pinned = useContext(PinnedConfigContext);
  const [rule] = useState(() => phoneRuleOf(pinned ?? usePublishedConfigStore.getState().config));
  return rule;
}
