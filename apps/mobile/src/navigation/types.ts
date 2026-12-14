import type { CardAccess } from '@ezazi/clinical-rules';
/**
 * Navigation type definitions — central source of truth.
 * Add new screens here so route names are type-safe.
 */
export type RootStackParamList = {
  // Auth stack
  Splash: undefined;
  Setup: undefined;
  Login: undefined;
  PrivacyNotice: undefined;
  // `origin` — which screen "Forgot password?" was tapped from (Setup or
  // Login), threaded through all 3 steps so the success dialog's "Back to
  // Login" can return there instead of always landing on Login.
  ForgotPasswordRequest: { origin: 'Setup' | 'Login' };
  ForgotPasswordVerify: { phoneNumber: string; countryCode: string; origin: 'Setup' | 'Login' };
  // resetToken — verifyOtp's short-lived JWT (expiresIn: 600s), required by
  // resetPassword; always the one from the latest verify response, never cached.
  ForgotPasswordReset: { userUuid: string; origin: 'Setup' | 'Login'; resetToken: string };

  // App stack
  Home: undefined;
  /** The visit whose labour timeline is shown, read from the database. */
  Timeline: VisitRouteParams;
  /** One card of that visit, opened from Record Now to capture its observations. */
  // `access`: how the Timeline opens the card (Record Now = write; Show = edit or read).
  CardCapture: VisitRouteParams & { encounterUuid: string; access: Exclude<CardAccess, 'none'> };
  /** Stage 3: the delivery details of that visit, opened when the nurse ends Stage 2 with "Stage 3 & early postpartum". */
  DeliveryDetails: VisitRouteParams;
};

/** Every labour route names its visit; the patient app bar reads it from here. */
export interface VisitRouteParams {
  visitUuid: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
