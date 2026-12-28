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
  // `origin`: where "Forgot password?" was tapped (Setup or Login), carried through all 3 steps
  // so the success dialog's "Back to Login" returns there.
  ForgotPasswordRequest: { origin: 'Setup' | 'Login' };
  ForgotPasswordVerify: { phoneNumber: string; countryCode: string; origin: 'Setup' | 'Login' };
  // resetToken — verifyOtp's short-lived JWT (expiresIn: 600s), required by
  // resetPassword; always the one from the latest verify response, never cached.
  ForgotPasswordReset: { userUuid: string; origin: 'Setup' | 'Login'; resetToken: string };

  // App stack
  Home: undefined;
  // Patient registration, two steps, for a new patient and for an edit. No params: the draft
  // (patient uuid, mode, an edit's `editOrigin`) lives in registrationDraft.store.
  AddPatientPersonal: undefined;
  AddPatientAddress: undefined;
  // Where a completed registration lands (PatientPopupScreen.tsx; the route kept its name). Only
  // the uuid survives the hop: the draft is cleared on save, and the screen re-reads the row.
  PatientRegistered: { patientUuid: string };
  // The patient profile, reached from patient search. The uuid only, as PatientRegistered: the
  // screen reads the patient from the database (navigation state is persisted).
  PatientProfile: { patientUuid: string };
  // Pregnancy Details, opened by Start Visit when she has no open visit. The
  // uuid only, as PatientProfile: the screen reads the rest from the database.
  PregnancyDetails: { patientUuid: string };
  // Search Patient, two tabs. `tab` picks the tab it opens on (no param: Ongoing Visits). Home asks
  // for Ongoing Visits from the search box, "View all" and the bottom bar's Patients item.
  SearchPatient: { tab?: SearchPatientTab } | undefined;
  // End Shift: pick the patients to hand over. Opened from the menu's End Shift row (wired in C3).
  EndShift: undefined;
  // Transfer Patients To: pick the nurse. Opened from End Shift's Continue with the picked visits.
  TransferPatients: { visitUuids: string[] };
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
