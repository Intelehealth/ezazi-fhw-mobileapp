import { describe, it, expect } from 'vitest';
import { FIELD_RULE_MESSAGE, inputTypePattern, textRule, type TextRuleField } from '../fieldRules';

const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}:${JSON.stringify(options)}` : key);
const code: TextRuleField = { visible: true, required: true, validation: { inputType: 'Alphanumeric', minLength: 1 } };

const messages = (field: TextRuleField, value: string) => {
  const result = textRule(field, t).safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('textRule', () => {
  it('requires a mandatory field after trimming, and never fails a hidden one', () => {
    expect(messages(code, '   ')).toEqual([FIELD_RULE_MESSAGE.required]);
    expect(messages({ ...code, visible: false, required: false }, '###')).toEqual([]);
  });

  it('applies lengths, input type and pattern', () => {
    const phone: TextRuleField = {
      visible: true,
      required: true,
      validation: { inputType: 'Number', minLength: 10, maxLength: 10, pattern: '^9\\d{9}$' },
    };
    expect(messages(phone, '123')).toEqual([`${FIELD_RULE_MESSAGE.minLength}:{"min":10}`, FIELD_RULE_MESSAGE.pattern]);
    expect(messages(phone, '9123456789')).toEqual([]);
    expect(messages(phone, '91234x6789')).toEqual([FIELD_RULE_MESSAGE.inputType, FIELD_RULE_MESSAGE.pattern]);
    expect(messages(code, 'A-12')).toEqual([FIELD_RULE_MESSAGE.inputType]);
  });
});

describe('textRule with a pattern that does not compile', () => {
  it('skips that pattern and never throws (the resolver drops such patterns first)', () => {
    const field: TextRuleField = { visible: true, required: false, validation: { inputType: 'Text', pattern: '([a-z' } };
    expect(messages(field, 'anything')).toEqual([]);
  });
});

describe('inputTypePattern', () => {
  it('adds allowed symbols literally, escaping class characters', () => {
    const pattern = inputTypePattern({ inputType: 'Alphanumeric', allowedSymbols: " -'^]\\" })!;
    expect(pattern.test("Mary-Jane O'Neil 2")).toBe(true);
    expect(pattern.test('a^]\\')).toBe(true);
    expect(pattern.test('a#')).toBe(false);
  });

  it('Number is digits only, Alphanumeric is letters and digits, and Text has nothing to check', () => {
    expect(inputTypePattern({ inputType: 'Number' })!.test('0123456789')).toBe(true);
    expect(inputTypePattern({ inputType: 'Number' })!.test('12a')).toBe(false);
    expect(inputTypePattern({ inputType: 'Alphanumeric' })!.test('B12')).toBe(true);
    expect(inputTypePattern({ inputType: 'Text' })).toBeNull();
    expect(inputTypePattern({})).toBeNull();
  });

  it('accepts a local-script value under Text (no character is refused)', () => {
    const field: TextRuleField = { visible: true, required: true, validation: { inputType: 'Text' } };
    expect(messages(field, 'सीता 12 - ঢাকা')).toEqual([]);
  });
});
