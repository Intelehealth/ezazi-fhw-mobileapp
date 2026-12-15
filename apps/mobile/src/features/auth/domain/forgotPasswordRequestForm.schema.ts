import { z } from 'zod';
import { isPhoneNumber, type PhoneRule } from '@/core/config/published';
import { PROVIDER_ROLE_NURSE } from '@/core/db/constants/literals';

type Translate = (key: string) => string;

/** Role value (in the requestOtp response's `roles`) that marks a health-worker account. */
export const HEALTH_WORKER_ROLE = PROVIDER_ROLE_NURSE;

const NAMESPACE = 'forgotPassword.request.errors';

/** `phone`: the deployment's phone rule from config (`usePhoneRule`). */
export function createForgotPasswordRequestFormSchema(t: Translate, phone: PhoneRule) {
  return z.object({
    phoneNumber: z.string().superRefine((value, ctx) => {
      const trimmed = value.trim();
      if (!trimmed) {
        ctx.addIssue({ code: 'custom', message: t(`${NAMESPACE}.phoneRequired`) });
      } else if (!isPhoneNumber(trimmed, phone)) {
        ctx.addIssue({ code: 'custom', message: t(`${NAMESPACE}.phoneInvalid`) });
      }
    }),
  });
}

export type ForgotPasswordRequestFormValues = z.infer<ReturnType<typeof createForgotPasswordRequestFormSchema>>;
