import { describe, expect, it } from 'vitest';
import {
  NURSE_MINIMUM_AGE,
  hwProfileSchema,
} from '../../../../modules/dashboard/hw-profile/hw-profile.validation';

/** The local date `years` years before today, shifted by `days`, as YYYY-MM-DD. */
function yearsAgo(years: number, days = 0): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function nurse(birthdate: string) {
  return {
    givenName: 'Demo',
    middleName: 'Nurse',
    familyName: 'User',
    gender: 'F',
    birthdate,
    phoneNumber: '9999999999',
    whatsapp: '9999999999',
    emailId: 'nurse@example.com',
    facilityName: 'Demo Facility',
    providerWard: 'Labor Ward',
  };
}

/** The birthdate's message, or undefined when it passes. */
function birthdateMessage(birthdate: string): string | undefined {
  const result = hwProfileSchema.safeParse(nurse(birthdate));
  return result.error?.issues.find(issue => issue.path[0] === 'birthdate')
    ?.message;
}

describe('hwProfileSchema birthdate/age', () => {
  it('accepts a nurse who turns 22 today', () => {
    expect(NURSE_MINIMUM_AGE).toBe(22);
    expect(hwProfileSchema.safeParse(nurse(yearsAgo(22))).success).toBe(true);
  });

  it('rejects a nurse one day short of 22', () => {
    expect(birthdateMessage(yearsAgo(22, 1))).toBe(
      'Age should be greater than or equal to 22'
    );
  });

  it("does not hold a nurse to the doctor's minimum of 25", () => {
    expect(birthdateMessage(yearsAgo(23))).toBeUndefined();
  });

  it('still requires a date of birth', () => {
    expect(birthdateMessage('')).toBe('Enter DOB');
  });
});
