import { clientConfig } from '@/core/config/clients';
import { isPhoneNumber, phoneRuleOf } from '../phoneRule';
import { resolveFallback, resolveWithFallback } from '../runtime/fallback';

const mobile = (validation: Record<string, unknown>) =>
  resolveWithFallback(
    { schemaVersion: 1, configVersion: 2, screens: { registration: { sections: [{ key: 'personal', fields: [{ key: 'mobileNumber', validation }] }] } } },
    'default',
  );

describe('phoneRuleOf', () => {
  it("on the fallback, is the build's client profile", () => {
    expect(phoneRuleOf(resolveFallback('default'))).toEqual({
      callingCode: clientConfig.phone.dialCode,
      minLength: clientConfig.phone.numberLength,
      maxLength: clientConfig.phone.numberLength,
    });
  });

  it("is the server's mobile-number rule when it sends one", () => {
    const result = mobile({ callingCode: '+880', inputType: 'Number', minLength: 11, maxLength: 11 });
    if (result.kind !== 'resolved') throw new Error('rejected');
    expect(phoneRuleOf(result.config)).toEqual({ callingCode: '+880', minLength: 11, maxLength: 11 });
  });

  it('keeps the fallback calling code when the server sends only lengths', () => {
    const result = mobile({ minLength: 7, maxLength: 10 });
    if (result.kind !== 'resolved') throw new Error('rejected');
    expect(phoneRuleOf(result.config)).toEqual({ callingCode: clientConfig.phone.dialCode, minLength: 7, maxLength: 10 });
  });
});

describe('isPhoneNumber', () => {
  const rule = { callingCode: '+880', minLength: 7, maxLength: 11 };
  it('takes digits only, within the length', () => {
    expect(isPhoneNumber('1234567', rule)).toBe(true);
    expect(isPhoneNumber('01712345678', rule)).toBe(true);
    expect(isPhoneNumber('123456', rule)).toBe(false);
    expect(isPhoneNumber('017123456789', rule)).toBe(false);
    expect(isPhoneNumber('12345a7', rule)).toBe(false);
  });
});
