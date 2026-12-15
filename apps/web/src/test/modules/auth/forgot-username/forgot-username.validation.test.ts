import { describe, expect, it } from 'vitest';
import {
  emailContactSchema,
  phoneContactSchema,
} from '../../../../modules/auth/forgot-username/forgot-username.validation';

describe('phoneContactSchema', () => {
  it('rejects an empty phone number', () => {
    const result = phoneContactSchema.safeParse({ phone: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Please enter mobile number');
  });

  it('rejects a too-short/non-digit phone number', () => {
    const result = phoneContactSchema.safeParse({ phone: '123' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(
      'Please enter valid mobile number'
    );
  });

  it('rejects a bare dial code with no number dialed yet (PhoneInput default-country prefill)', () => {
    const result = phoneContactSchema.safeParse({ phone: '+91' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(
      'Please enter valid mobile number'
    );
  });

  /* Tester report: a 5-digit number got "The OTP has been sent." */
  it.each(['+9198765', '+91987654321'])(
    'rejects %s: too short or too long for an Indian number',
    phone => {
      const result = phoneContactSchema.safeParse({ phone });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toBe(
        'Please enter valid mobile number'
      );
    }
  );

  it("checks each number against its own country's rules", () => {
    /* Nepal: a 10-digit mobile number; the US: 10 digits. */
    expect(
      phoneContactSchema.safeParse({ phone: '+9779841234567' }).success
    ).toBe(true);
    expect(
      phoneContactSchema.safeParse({ phone: '+12015550123' }).success
    ).toBe(true);
    expect(phoneContactSchema.safeParse({ phone: '+97798412' }).success).toBe(
      false
    );
  });

  it('accepts a plausible E.164 phone number', () => {
    expect(
      phoneContactSchema.safeParse({ phone: '+919876543210' }).success
    ).toBe(true);
  });
});

describe('emailContactSchema', () => {
  it('rejects an empty email', () => {
    const result = emailContactSchema.safeParse({ email: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Please enter email');
  });

  it('rejects a malformed email', () => {
    const result = emailContactSchema.safeParse({ email: 'not-an-email' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Please enter valid email');
  });

  it('accepts a well-formed email', () => {
    expect(
      emailContactSchema.safeParse({ email: 'nurse1@example.com' }).success
    ).toBe(true);
  });
});
