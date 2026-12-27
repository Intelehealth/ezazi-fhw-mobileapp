import type { CardAccess } from '@ezazi/clinical-rules';
import type { SearchPatientTab } from '@/features/search/domain/searchPatient.types';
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
  // Patient registration, two steps, used for a new patient and for an edit.
  // Both take no params: the draft lives in registrationDraft.store, not in
  // navigation — the patient uuid, the mode, and for an edit the screen it
  // returns to (`editOrigin`). Edit mode adds no param here.
  AddPatientPersonal: undefined;
  AddPatientAddress: undefined;
  // Where a completed registration lands. The first app-stack route to take a
  // required param, and for a specific reason: `submitRegistration` clears the
  // draft the moment the write succeeds, so the uuid on its result is the only
  // thing about the patient that survives the hop. The screen re-reads the row
  // it names rather than carrying patient data through navigation state, which
  // React Navigation persists.
  //
  // The name stays `PatientRegistered` now that the screen it points at has
  // been renamed to `PatientPopupScreen.tsx` (2026-12-06). It was always
  // accurate - this route IS what a completed registration lands on - and
  // renaming it would move this entry, the navigator and the address step's
  // `reset` call for no gain.
  PatientRegistered: { patientUuid: string };
  // The patient profile, reached from patient search. Same shape as
  // PatientRegistered and for the same reason: the screen reads the patient
  // back out of the database under the uuid rather than carrying patient data
  // through navigation state, which React Navigation persists.
  PatientProfile: { patientUuid: string };
  // Pregnancy Details, opened by Start Visit when she has no open visit. The
  // uuid only, as PatientProfile: the screen reads the rest from the database.
  PregnancyDetails: { patientUuid: string };
  // Search Patient, two tabs. `tab` picks the tab it opens on; with no param it
  // opens on Ongoing Visits. Home opens it from the search box, "View all" and
  // the bottom bar's Patients item, each asking for Ongoing Visits.
  SearchPatient: { tab?: SearchPatientTab } | undefined;
  // End Shift: pick the patients to hand over. Opened from the menu's End Shift row (wired in C3).
  EndShift: undefined;
  // Transfer Patients To: pick the nurse. Opened from End Shift's Continue; which patients go is the code track's (C10/C11).
  TransferPatients: undefined;
  /** The visit whose labour timeline is shown, read from the database. */
  Timeline: VisitRouteParams;
  /** One card of that visit, opened from Record Now to capture its observations. */
  // `access`: how the Timeline opens the card (Record Now = write; Show = edit or read).
  CardCapture: VisitRouteParams & { encounterUuid: string; access: Exclude<CardAccess, 'none'> };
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
