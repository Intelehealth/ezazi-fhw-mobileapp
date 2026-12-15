import { z } from 'zod';
import { birthdateSchema, profileSchema } from '../profile/profile.validation';

/** The youngest a nurse can be, by the date of birth on their profile. */
export const NURSE_MINIMUM_AGE = 22;

/**
 * hw-profile.component.ts's `personalInfoForm` — the doctor form's person
 * and contact fields (same validators, reused from profileSchema), minus the
 * doctor-only qualification/specialization/registration/signature fields and
 * State. Ward and facility stay required, as in the Angular source. The
 * minimum age is a nurse's (22), not a doctor's (25).
 */
export const hwProfileSchema = profileSchema
  .innerType()
  .pick({
    givenName: true,
    middleName: true,
    familyName: true,
    gender: true,
    birthdate: true,
    phoneNumber: true,
    whatsapp: true,
    emailId: true,
    facilityName: true,
    providerWard: true,
  })
  /* A nurse's own minimum age, in place of the doctor's. */
  .extend({ birthdate: birthdateSchema(NURSE_MINIMUM_AGE) });

export type HwProfileFormValues = z.infer<typeof hwProfileSchema>;
