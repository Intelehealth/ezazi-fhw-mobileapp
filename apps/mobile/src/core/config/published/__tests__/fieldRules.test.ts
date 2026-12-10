import { FIELD_RULE_MESSAGE, textRule, textRules } from '@ezazi/schemas';
import { toFieldView, type FieldView } from '../fieldView';
import { resolveFallback, resolveWithFallback } from '../runtime/fallback';

const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}:${JSON.stringify(options)}` : key);
const bundled = resolveFallback('default');
const view = (path: Parameters<typeof toFieldView>[1]) => toFieldView(bundled, path, 'en');

const messages = (field: FieldView, value: string) => {
  const result = textRule(field, t).safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('toFieldView', () => {
  it('maps the bundled first name', () => {
    expect(view('registration.personal.firstName')).toMatchObject({
      visible: true,
      required: true,
      editable: true,
      labelOverride: null,
      range: null,
    });
  });

  it('uses a server label only for its own language', () => {
    const result = resolveWithFallback(
      { schemaVersion: 1, configVersion: 2, screens: { setup: { fields: [{ key: 'location', label: { hi: 'स्थान' } }] } } },
      'default',
    );
    if (result.kind !== 'resolved') throw new Error('rejected');
    expect(toFieldView(result.config, 'setup.location', 'hi').labelOverride).toBe('स्थान');
    expect(toFieldView(result.config, 'setup.location', 'en').labelOverride).toBeNull();
  });

  it('falls back to the base language, and treats a blank server label as no label', () => {
    const result = resolveWithFallback(
      { schemaVersion: 1, configVersion: 2, screens: { setup: { fields: [{ key: 'location', label: { en: 'Place', hi: '  ' } }] } } },
      'default',
    );
    if (result.kind !== 'resolved') throw new Error('rejected');
    expect(toFieldView(result.config, 'setup.location', 'en-IN').labelOverride).toBe('Place');
    expect(toFieldView(result.config, 'setup.location', 'hi').labelOverride).toBeNull();
  });

  it('is never required while hidden', () => {
    const result = resolveWithFallback(
      {
        schemaVersion: 1,
        configVersion: 2,
        screens: { registration: { sections: [{ key: 'personal', fields: [{ key: 'middleName', isEnabled: false }] }] } },
      },
      'default',
    );
    if (result.kind !== 'resolved') throw new Error('rejected');
    expect(toFieldView(result.config, 'registration.personal.middleName', 'en')).toMatchObject({ visible: false, required: false });
  });
});

describe('textRule', () => {
  const firstName = view('registration.personal.firstName');

  it('requires a mandatory field, after trimming', () => {
    expect(messages(firstName, '   ')).toEqual([FIELD_RULE_MESSAGE.required]);
    expect(messages(view('registration.personal.middleName'), '')).toEqual([]);
  });

  it('adds no input type on the fallback: the screen\'s own rule decides', () => {
    expect(messages(firstName, 'सीता')).toEqual([]);
    expect(messages(firstName, 'Navi Mumbai')).toEqual([]);
  });

  it('applies an input type the server sends', () => {
    const latin: FieldView = { ...firstName, validation: { inputType: 'Alphanumeric', allowedSymbols: '' } };
    const unicode: FieldView = { ...firstName, validation: { inputType: 'Text', allowedSymbols: " '-" } };
    expect(messages(latin, 'Sita')).toEqual([]);
    expect(messages(latin, 'सीता')).toEqual([FIELD_RULE_MESSAGE.inputType]);
    expect(messages(unicode, 'सीता')).toEqual([]);
    expect(messages(unicode, 'Sita2')).toEqual([]);   // Text accepts any character
  });

  it('applies lengths and the pattern from config', () => {
    const field: FieldView = {
      ...firstName,
      validation: { inputType: 'Number', minLength: 10, maxLength: 10, pattern: '^9\\d{9}$' },
    };
    expect(messages(field, '123')).toEqual([`${FIELD_RULE_MESSAGE.minLength}:{"min":10}`, FIELD_RULE_MESSAGE.pattern]);
    expect(messages(field, '8123456789')).toEqual([FIELD_RULE_MESSAGE.pattern]);
    expect(messages(field, '9123456789')).toEqual([]);
  });

  it('never fails a hidden field', () => {
    expect(messages({ ...firstName, visible: false, required: false }, '###')).toEqual([]);
  });

  it('builds one object for a form', () => {
    const schema = textRules({ first: firstName, middle: view('registration.personal.middleName') }, t);
    expect(schema.safeParse({ first: 'Sita', middle: '' }).success).toBe(true);
    expect(schema.safeParse({ first: '', middle: '' }).success).toBe(false);
  });
});
