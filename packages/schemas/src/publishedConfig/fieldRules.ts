import { z } from 'zod';
import type { FieldValidation } from './schema';

/** Turns a message key into text; the app passes its i18n `t`. */
export type Translate = (key: string, options?: Record<string, unknown>) => string;

/** What a text rule needs to know about one configured field (the app's `FieldView` has these). */
export interface TextRuleField {
  readonly visible: boolean;
  readonly required: boolean;
  readonly validation: FieldValidation | null;
}

/** Translation keys of the messages `textRule` reports. */
export const FIELD_RULE_MESSAGE = {
  required: 'config.validation.required',
  minLength: 'config.validation.minLength',
  maxLength: 'config.validation.maxLength',
  charset: 'config.validation.charset',
  pattern: 'config.validation.pattern',
} as const;

const CHARSET_CLASS: Readonly<Record<NonNullable<FieldValidation['charset']>, string | null>> = {
  any: null,
  digits: '0-9',
  alphanumeric: 'A-Za-z0-9',
  latinLetters: 'A-Za-z',
  unicodeLetters: '\\p{L}\\p{M}',
};

const compiled = new Map<string, RegExp | null>();

/** The compiled pattern, or null when it doesn't compile (the resolver drops those; this never throws). */
function regex(source: string): RegExp | null {
  if (!compiled.has(source)) {
    let found: RegExp | null = null;
    try {
      found = new RegExp(source, 'u');
    } catch {
      found = null;
    }
    compiled.set(source, found);
  }
  return compiled.get(source) ?? null;
}

const escapeForClass = (symbols: string) => symbols.replace(/[\\\]^-]/g, '\\$&');

/** The whole-value regex for a charset plus its extra symbols; null for `any` or no charset. */
export function charsetPattern(validation: FieldValidation): RegExp | null {
  const letters = validation.charset ? CHARSET_CLASS[validation.charset] : null;
  if (letters === null) return null;
  return regex(`^[${letters}${escapeForClass(validation.allowedSymbols ?? '')}]*$`);
}

/**
 * The zod rule for a configured text field: required, lengths, charset, then pattern, on the trimmed
 * value. A hidden field always passes. Numeric fields are checked by clinical-rules.
 */
export function textRule(field: TextRuleField, t: Translate): z.ZodType<string> {
  const validation = field.validation ?? {};
  return z.string().superRefine((raw, context) => {
    if (!field.visible) return;
    const value = raw.trim();
    const fail = (key: string, options?: Record<string, unknown>) =>
      context.addIssue({ code: 'custom', message: t(key, options) });

    if (value.length === 0) {
      if (field.required) fail(FIELD_RULE_MESSAGE.required);
      return;
    }
    if (validation.minLength !== undefined && value.length < validation.minLength) {
      fail(FIELD_RULE_MESSAGE.minLength, { min: validation.minLength });
    }
    if (typeof validation.maxLength === 'number' && value.length > validation.maxLength) {
      fail(FIELD_RULE_MESSAGE.maxLength, { max: validation.maxLength });
    }
    const charset = charsetPattern(validation);
    if (charset && !charset.test(value)) fail(FIELD_RULE_MESSAGE.charset);
    const pattern = validation.pattern ? regex(validation.pattern) : null;
    if (pattern && !pattern.test(value)) fail(FIELD_RULE_MESSAGE.pattern);
  });
}

/** One zod object for a form's configured text fields, keyed by the form's own field names. */
export function textRules<K extends string>(fields: Readonly<Record<K, TextRuleField>>, t: Translate) {
  const shape = {} as Record<K, z.ZodType<string>>;
  for (const key of Object.keys(fields) as K[]) shape[key] = textRule(fields[key], t);
  return z.object(shape);
}
