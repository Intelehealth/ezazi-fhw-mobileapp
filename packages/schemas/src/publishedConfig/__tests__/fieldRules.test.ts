import { describe, it, expect } from 'vitest';
import { FIELD_RULE_MESSAGE, charsetPattern, textRule, type TextRuleField } from '../fieldRules';

const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}:${JSON.stringify(options)}` : key);
const name: TextRuleField = { visible: true, required: true, validation: { charset: 'latinLetters', minLength: 1 } };

const messages = (field: TextRuleField, value: string) => {
  const result = textRule(field, t).safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('textRule', () => {
  it('requires a mandatory field after trimming, and never fails a hidden one', () => {
    expect(messages(name, '   ')).toEqual([FIELD_RULE_MESSAGE.required]);
    expect(messages({ ...name, visible: false, required: false }, '###')).toEqual([]);
  });

  it('applies lengths, charset and pattern', () => {
    const phone: TextRuleField = {
      visible: true,
      required: true,
      validation: { charset: 'digits', minLength: 10, maxLength: 10, pattern: '^9\\d{9}$' },
    };
    expect(messages(phone, '123')).toEqual([`${FIELD_RULE_MESSAGE.minLength}:{"min":10}`, FIELD_RULE_MESSAGE.pattern]);
    expect(messages(phone, '9123456789')).toEqual([]);
    expect(messages(name, 'Sita2')).toEqual([FIELD_RULE_MESSAGE.charset]);
  });
});

describe('textRule with a pattern that does not compile', () => {
  it('skips that pattern and never throws (the resolver drops such patterns first)', () => {
    const field: TextRuleField = { visible: true, required: false, validation: { charset: 'any', pattern: '([a-z' } };
    expect(messages(field, 'anything')).toEqual([]);
  });
});

describe('charsetPattern', () => {
  it('adds allowed symbols literally, escaping class characters', () => {
    const pattern = charsetPattern({ charset: 'latinLetters', allowedSymbols: " -'^]\\" })!;
    expect(pattern.test("Mary-Jane O'Neil")).toBe(true);
    expect(pattern.test('a^]\\')).toBe(true);
    expect(pattern.test('a1')).toBe(false);
  });

  it('accepts any letter for unicodeLetters, and nothing to check for any', () => {
    expect(charsetPattern({ charset: 'unicodeLetters' })!.test('सीता')).toBe(true);
    expect(charsetPattern({ charset: 'any' })).toBeNull();
  });
});
