import type { PhoneRule } from '@/core/config/published';
import { clientConfig } from '@/core/config/clients';
import { HEALTH_WORKER_ROLE, createForgotPasswordRequestFormSchema } from '../forgotPasswordRequestForm.schema';

const t = (key: string) => key;
const NAMESPACE = 'forgotPassword.request.errors';
// The fallback's rule is the build's client profile (core/config/published/__tests__/phoneRule.test.ts).
const fallbackRule: PhoneRule = {
  callingCode: clientConfig.phone.dialCode,
  minLength: clientConfig.phone.numberLength,
  maxLength: clientConfig.phone.numberLength,
};
const validNumber = '9'.repeat(clientConfig.phone.numberLength);
const valid = (value: string, rule: PhoneRule = fallbackRule) =>
  createForgotPasswordRequestFormSchema(t, rule).safeParse({ phoneNumber: value }).success;

describe('the phone rule', () => {
  it("on the fallback, takes exactly the active client's digit count", () => {
    expect(valid(validNumber)).toBe(true);
    expect(valid(validNumber.slice(1))).toBe(false);
    expect(valid(`${validNumber}9`)).toBe(false);
    expect(valid(`${validNumber.slice(1)}a`)).toBe(false);
  });

  it("follows the server's rule, e.g. 11 digits", () => {
    const bangladesh: PhoneRule = { callingCode: '+880', minLength: 11, maxLength: 11 };
    expect(valid('01712345678', bangladesh)).toBe(true);
    expect(valid(validNumber, bangladesh)).toBe(false);
  });
});

describe('createForgotPasswordRequestFormSchema', () => {

  it('accepts a phone number of the correct length', () => {
    const schema = createForgotPasswordRequestFormSchema(t, fallbackRule);
    const result = schema.safeParse({ phoneNumber: validNumber });
    expect(result.success).toBe(true);
  });

  it('reports phoneRequired for an empty/whitespace-only number', () => {
    const schema = createForgotPasswordRequestFormSchema(t, fallbackRule);
    const result = schema.safeParse({ phoneNumber: '   ' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(`${NAMESPACE}.phoneRequired`);
    }
  });

  it('reports phoneInvalid for a non-empty number of the wrong length', () => {
    const schema = createForgotPasswordRequestFormSchema(t, fallbackRule);
    const result = schema.safeParse({ phoneNumber: '123' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(`${NAMESPACE}.phoneInvalid`);
    }
  });

});

describe('HEALTH_WORKER_ROLE', () => {
  it('is the nurse role value the server sends, from core/db/constants', () => {
    expect(HEALTH_WORKER_ROLE).toBe('Organizational: Nurse');
  });
});
