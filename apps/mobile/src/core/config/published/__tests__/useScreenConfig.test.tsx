import '@/core/i18n';
import { renderHook } from '@testing-library/react-native';
import { z } from 'zod';
import { useScreenConfig } from '..';
import { resetConfigForTests, setConfigForTests } from '../testing';

jest.mock('@/core/api/config.api', () => ({ fetchPublishedConfig: jest.fn() }));

const personal = (fields: Record<string, unknown>[]) =>
  setConfigForTests({ screens: { registration: { sections: [{ key: 'personal', fields }] } } });

// The screen's own schema: the loosest the app accepts.
const base = z.object({ firstName: z.string(), middleName: z.string(), givenName: z.string() });
const values = { firstName: 'Asha', middleName: '', givenName: '' };

beforeEach(() => resetConfigForTests());

describe('useScreenConfig', () => {
  it('on the fallback, shows every field and adds nothing to the screen schema', () => {
    const { result } = renderHook(() => useScreenConfig('registration'));
    expect(result.current.show('personal.middleName')).toBe(true);
    expect(result.current.props('personal.middleName', 'registration.middleName').label).toBeTruthy();
    expect(result.current.schema(base).safeParse(values).success).toBe(true);
  });

  it('adds the server rules to a shown field, matched by its key', () => {
    personal([{ key: 'firstName', validation: { maxLength: 3 } }]);
    const { result } = renderHook(() => useScreenConfig('registration'));
    const parsed = result.current.schema(base).safeParse(values);
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.path).toEqual(['firstName']);
  });

  it('matches a differently named form field through `names`', () => {
    personal([{ key: 'middleName', isMandatory: true }]);
    const { result } = renderHook(() => useScreenConfig('registration'));
    expect(result.current.schema(base).safeParse(values).success).toBe(false);
    const renamed = z.object({ fatherName: z.string() });
    const parsed = result.current.schema(renamed, { fatherName: 'personal.middleName' }).safeParse({ fatherName: '' });
    expect(parsed.error?.issues[0]?.path).toEqual(['fatherName']);
  });

  it('skips every check on a hidden field, the base schema\'s included', () => {
    personal([{ key: 'middleName', isEnabled: false }]);
    const { result } = renderHook(() => useScreenConfig('registration'));
    const strict = z.object({ middleName: z.string().min(1) });
    expect(result.current.show('personal.middleName')).toBe(false);
    expect(result.current.schema(strict).safeParse({ middleName: '' }).success).toBe(true);
  });

  it('keeps a field the admin may not hide on screen (only HIDEABLE_FIELDS can be hidden)', () => {
    personal([{ key: 'firstName', isEnabled: false }]);
    const { result } = renderHook(() => useScreenConfig('registration'));
    expect(result.current.show('personal.firstName')).toBe(true);
    expect(result.current.schema(base).safeParse({ ...values, firstName: '' }).success).toBe(false);
  });

  describe('on a screen schema shaped like Registration (own messages, an object-level superRefine)', () => {
    // Per-field rule with the screen's own message, as the personal step writes it.
    const requiredText = (message: string) =>
      z.string().superRefine((value, ctx) => {
        if (!value.trim()) ctx.addIssue({ code: 'custom', message });
      });
    const personalSchema = z.object({ firstName: requiredText('Please enter first name'), lastName: requiredText('Please enter last name') });
    // One object-level rule over all fields, as the address step writes it.
    const addressSchema = z
      .object({ village: z.string(), addressLine2: z.string(), postalCode: z.string() })
      .superRefine((data, ctx) => {
        if (!/^\p{L}[\p{L}\p{M} '-]*$/u.test(data.village.trim())) ctx.addIssue({ code: 'custom', message: 'village', path: ['village'] });
        if (data.addressLine2.length > 5) ctx.addIssue({ code: 'custom', message: 'line2', path: ['addressLine2'] });
        if (data.postalCode && !/^\d{6}$/.test(data.postalCode)) ctx.addIssue({ code: 'custom', message: 'postal', path: ['postalCode'] });
      });
    const address = (fields: Record<string, unknown>[]) =>
      setConfigForTests({ screens: { registration: { sections: [{ key: 'address', fields }] } } });
    const messages = (parsed: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
      (parsed.error?.issues ?? []).map((issue) => `${String(issue.path[0])}: ${issue.message}`);

    it('on the fallback, behaves exactly as the screen schema: its rules and its messages', () => {
      const { result } = renderHook(() => useScreenConfig('registration'));
      expect(messages(result.current.schema(personalSchema).safeParse({ firstName: ' ', lastName: '' }))).toEqual([
        'firstName: Please enter first name',
        'lastName: Please enter last name',
      ]);
      const addressCfg = result.current.schema(addressSchema, { village: 'address.villageTownCity' });
      expect(addressCfg.safeParse({ village: 'Navi Mumbai', addressLine2: '', postalCode: '400703' }).success).toBe(true);
      expect(addressCfg.safeParse({ village: 'पुणे', addressLine2: '', postalCode: '' }).success).toBe(true);
      expect(messages(addressCfg.safeParse({ village: 'Pune', addressLine2: '', postalCode: '40070' }))).toEqual(['postalCode: postal']);
    });

    it('lets a field the server makes optional be left blank, but still checks what is typed', () => {
      personal([{ key: 'lastName', isMandatory: false }]);
      const { result } = renderHook(() => useScreenConfig('registration'));
      expect(result.current.props('personal.lastName', 'k').required).toBe(false);
      expect(result.current.schema(personalSchema).safeParse({ firstName: 'Asha', lastName: '' }).success).toBe(true);
      expect(messages(result.current.schema(personalSchema).safeParse({ firstName: '', lastName: '' }))).toEqual([
        'firstName: Please enter first name',
      ]);
    });

    it('adds the server rules after the screen rules, one message per field', () => {
      personal([{ key: 'firstName', validation: { maxLength: 3 } }]);
      const { result } = renderHook(() => useScreenConfig('registration'));
      const parsed = result.current.schema(personalSchema).safeParse({ firstName: '', lastName: 'Rai' });
      expect(messages(parsed)).toEqual(['firstName: Please enter first name']);
      expect(result.current.schema(personalSchema).safeParse({ firstName: 'Ashaa', lastName: 'Rai' }).success).toBe(false);
    });

    it('drops the screen rule on a hidden field, even inside an object-level superRefine', () => {
      address([{ key: 'addressLine2', isEnabled: false }]);
      const { result } = renderHook(() => useScreenConfig('registration'));
      const addressCfg = result.current.schema(addressSchema, { village: 'address.villageTownCity' });
      const values = { village: 'Pune', addressLine2: 'a stored long line', postalCode: '' };
      expect(addressCfg.safeParse(values)).toEqual({ success: true, data: values });
    });

    it('never drops a type error: zod skips the object-level rule after one, so it must still fail', () => {
      const { result } = renderHook(() => useScreenConfig('registration'));
      const addressCfg = result.current.schema(addressSchema, { village: 'address.villageTownCity' });
      expect(addressCfg.safeParse({ village: '', addressLine2: '', postalCode: null }).success).toBe(false);
      address([{ key: 'addressLine2', isEnabled: false }]);
      const hidden = renderHook(() => useScreenConfig('registration')).result.current;
      expect(hidden.schema(addressSchema, { village: 'address.villageTownCity' }).safeParse({ village: '', postalCode: '' }).success).toBe(false);
    });
  });

  it('requires a mandatory list to have an entry', () => {
    setConfigForTests({ screens: { visitDetails: { sections: [{ key: 'obstetricHistory', fields: [{ key: 'riskFactors', isMandatory: true }] }] } } });
    const { result } = renderHook(() => useScreenConfig('visitDetails'));
    const schema = result.current.schema(z.object({ riskFactors: z.array(z.string()) }));
    expect(schema.safeParse({ riskFactors: [] }).success).toBe(false);
    expect(schema.safeParse({ riskFactors: ['None'] }).success).toBe(true);
  });

  it('makes a locked field read-only only when editing a saved record', () => {
    personal([{ key: 'firstName', isEditable: false }]);
    const create = renderHook(() => useScreenConfig('registration'));
    const edit = renderHook(() => useScreenConfig('registration', { mode: 'edit' }));
    expect(create.result.current.props('personal.firstName', 'k').editable).toBe(true);
    expect(edit.result.current.props('personal.firstName', 'k').editable).toBe(false);
  });

  it('never blocks Save on a field locked while editing a saved record', () => {
    personal([{ key: 'firstName', isEditable: false, validation: { maxLength: 3 } }]);
    const strict = z.object({ firstName: z.string().min(1) });
    const create = renderHook(() => useScreenConfig('registration'));
    const edit = renderHook(() => useScreenConfig('registration', { mode: 'edit' }));
    expect(create.result.current.schema(strict).safeParse({ firstName: '' }).success).toBe(false);
    expect(edit.result.current.schema(strict).safeParse({ firstName: '' }).success).toBe(true);
    expect(edit.result.current.schema(strict).safeParse({ firstName: 'Old long name' }).success).toBe(true);
  });

  it('keeps the config it opened with', () => {
    const { result, rerender } = renderHook(() => useScreenConfig('registration'));
    personal([{ key: 'middleName', isEnabled: false }]);
    rerender({});
    expect(result.current.show('personal.middleName')).toBe(true);
  });
});
