import { isValidPhoneNumber } from 'libphonenumber-js/max';
import { z } from 'zod';

/**
 * The phone field is react-international-phone's <PhoneInput> (see
 * contact-tabs.component.tsx), which reports its value in E.164 format:
 * "+", the country's dial code, then the number typed. That component does
 * not validate, so the number is checked here against its own country's
 * rules with libphonenumber, as the Angular app's intl-tel-input does —
 * an Indian mobile number needs its 10 digits, so "+9198765" is refused
 * instead of an OTP being requested for it. The "max" metadata checks the
 * digits as well as the length, matching intl-tel-input's strictness. A bare
 * dial code ("+91", what the field holds before anything is typed) fails too.
 * Also reused by verification-method.component.tsx (screen 3), whose
 * phone/email tabs are structurally identical to this screen's.
 */
export const phoneContactSchema = z.object({
  phone: z
    .string()
    .min(1, 'Please enter mobile number')
    .refine(
      value => isValidPhoneNumber(value),
      'Please enter valid mobile number'
    ),
});

export const emailContactSchema = z.object({
  email: z
    .string()
    .min(1, 'Please enter email')
    .email('Please enter valid email'),
});

export type PhoneContactFormValues = z.infer<typeof phoneContactSchema>;
export type EmailContactFormValues = z.infer<typeof emailContactSchema>;
