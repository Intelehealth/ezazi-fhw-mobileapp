import type { LabourStage, PatientSummary, TimelineCheckpoint } from '@/features/labour-care-guide/domain/timeline.types';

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
  // Patient registration, two steps. Both take no params: the port is
  // create-path only, and the draft (including the patient uuid) lives in
  // registrationDraft.store, not in navigation. Edit mode adds a param here.
  AddPatientPersonal: undefined;
  AddPatientAddress: undefined;
  // Where a completed registration lands. The first app-stack route to take a
  // required param, and for a specific reason: `submitRegistration` clears the
  // draft the moment the write succeeds, so the uuid on its result is the only
  // thing about the patient that survives the hop. The screen re-reads the row
  // it names rather than carrying patient data through navigation state, which
  // React Navigation persists.
  //
  // The file is `PatientDetailScreen.tsx` while the route is `PatientRegistered`
  // - deliberate. Renaming the route touches every navigate call, and nothing
  // has earned that yet.
  PatientRegistered: { patientUuid: string };
  // All optional — TimelineScreen falls back to sample data when omitted
  // (no patient/checkpoint repository exists yet; see MOBILE_STACK.md §9).
  Timeline:
    | {
        patient?: PatientSummary;
        checkpoints?: TimelineCheckpoint[];
        activeStage?: LabourStage;
      }
    | undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
