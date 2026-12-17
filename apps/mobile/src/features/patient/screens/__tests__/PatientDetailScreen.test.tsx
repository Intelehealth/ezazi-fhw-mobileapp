import '@/core/i18n';
import { Image } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { showToast } from '@/core/utils/toast';
import { useAuthStore } from '@/core/session/auth.store';
import { useRegistrationDraftStore } from '../../stores/registrationDraft.store';
import { PatientDetailScreen } from '../PatientDetailScreen';
import {
  useRegisteredPatient,
  type RegisteredPatientSummary,
} from '../../stores/useRegisteredPatient';
import { findOpenVisitUuid, useOpenVisitUuid } from '../../stores/openVisit';
import { useLoggedInUserUuid } from '../../stores/loggedInUser';

// The screen calls useNavigation for its one way out. Same shape as
// PatientPopupScreen.test.tsx.
const mockNavigate = jest.fn();
const mockPopTo = jest.fn();
const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, popTo: mockPopTo, goBack: mockGoBack }),
  useRoute: () => ({ params: { patientUuid: PATIENT_UUID } }),
}));

// The read is the hook's job and it has its own test. What this file pins
// is what the screen DOES with each state the hook can report.
jest.mock('../../stores/useRegisteredPatient', () => ({
  useRegisteredPatient: jest.fn(),
}));

// Start Visit's tap-time read. Its own test covers the database side.
jest.mock('../../stores/openVisit', () => ({
  findOpenVisitUuid: jest.fn(),
  useOpenVisitUuid: jest.fn(),
}));

// The credentials read. Its own test covers the database side.
jest.mock('../../stores/loggedInUser', () => ({ useLoggedInUserUuid: jest.fn() }));

// Without this the real toast does nothing under jest, and "toast shown"
// cannot be asserted.
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));

const mockHook = useRegisteredPatient as jest.MockedFunction<typeof useRegisteredPatient>;
const mockOpenVisit = findOpenVisitUuid as jest.MockedFunction<typeof findOpenVisitUuid>;
const mockUseOpenVisit = useOpenVisitUuid as jest.MockedFunction<typeof useOpenVisitUuid>;
const mockUseLoggedInUser = useLoggedInUserUuid as jest.MockedFunction<
  typeof useLoggedInUserUuid
>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

/** The logged-in nurse (her provider uuid, as login stores it), and another one. */
const NURSE_UUID = '0b7d2c4e-5a19-4f63-8e2d-7c1a9b3f6e05';
/** The same nurse's OpenMRS user uuid, the one the server writes as creator. */
const NURSE_USER_UUID = '5c2e8a71-4b0d-4f9a-b3e6-1d7f0a9c2e48';
const OTHER_NURSE_UUID = '9e4a6f1d-2c83-4b57-a0e9-3d5b8c7f1a24';

/** A row with every line filled, so an empty one on screen is a bug. */
const SUMMARY: RegisteredPatientSummary = {
  name: 'Asha Patil',
  photoPath: null,
  photoVersion: null,
  gender: 'Female',
  dateOfBirth: '28 Apr 1998',
  age: '28',
  mobileNumber: '9876543210',
  alternateMobileNumber: '9123456780',
  country: 'India',
  state: 'Maharashtra',
  district: 'Pune',
  village: 'Sinnar',
  postalCode: '411038',
  fullAddress: '12 Market Road, Sinnar, Pune, Maharashtra, 411038',
};

const ready = (
  patient: RegisteredPatientSummary | null,
  patientId: string | null = null,
  creatorUuid: string | null = NURSE_UUID,
) => mockHook.mockReturnValue({ status: 'ready', patient, patientId, creatorUuid });

/**
 * The patient profile.
 *
 * MOST OF WHAT THIS SCREEN DRAWS IS NOT TESTED HERE, deliberately. The header,
 * the identity card and both sections have their own files and are the same
 * components the popup renders — re-asserting every label and every dash in
 * three places is how a suite gets slow and stops being read.
 *
 * What this file pins is what is DIFFERENT about the profile: the title, the
 * absent subtitle, the one-button footer, and where the X goes. The twelve
 * labels and the no-row dashes are here too, because they are the contract
 * that the profile wires the same sections the popup does — not because the
 * sections need testing again.
 */

/** The personal card's six, in the order it lays them out. */
const PERSONAL_LABELS = [
  'Name',
  'Gender',
  'Date of Birth',
  'Age',
  'Mobile Number',
  'Alternate Mobile Number',
];

/** The address card's, minus the full-width ADDRESS — see the count test. */
const ADDRESS_LABELS = [
  'Country',
  'Province/State',
  'District',
  'Village/Town/City',
  'Postal Code',
];

describe('PatientDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ready(SUMMARY);
    mockOpenVisit.mockReturnValue(null);
    mockUseOpenVisit.mockReturnValue(null);
    useAuthStore.setState({ userUuid: NURSE_UUID });
    mockUseLoggedInUser.mockReturnValue(NURSE_USER_UUID);
  });

  // 1 -------------------------------------------------------------------------

  describe('the header', () => {
    it('renders the profile title', () => {
      render(<PatientDetailScreen />);

      expect(screen.getByText('Patient Profile')).toBeTruthy();
    });

    /**
     * The profile frame has no subtitle line at all, so the screen passes no
     * `subtitle` prop — not an empty string, which would leave an empty Text
     * and a 6dp hole under the title. Asserting the popup's copy is absent is
     * what catches a copy-paste that brought it across.
     */
    it('does not render the popup subtitle', () => {
      render(<PatientDetailScreen />);

      expect(
        screen.queryByText(
          'Patient details have been saved. Review the information or start a visit.',
        ),
      ).toBeNull();
      expect(screen.queryByText('Patient Registered Successfully')).toBeNull();
    });
  });

  // 2 -------------------------------------------------------------------------

  describe('the twelve field labels', () => {
    it.each([...PERSONAL_LABELS, ...ADDRESS_LABELS])('renders %s', (label) => {
      render(<PatientDetailScreen />);

      expect(screen.getByText(label)).toBeTruthy();
    });

    /**
     * The twelfth. `patientDetail.fullAddress` and `patient.address.title` are
     * both "Address", so the section heading and the full-width field share a
     * string and `getByText` would find two nodes and throw. Asserting the
     * count is what keeps this honest — drop either one and it fails.
     */
    it('renders Address twice: the section heading and the full-width field', () => {
      render(<PatientDetailScreen />);

      expect(screen.getAllByText('Address')).toHaveLength(2);
    });
  });

  // 3 -------------------------------------------------------------------------

  /** The profile's footer is the popup's minus a button. */
  describe('the footer', () => {
    it('offers Start Visit', () => {
      render(<PatientDetailScreen />);

      expect(screen.getByRole('button', { name: 'Start Visit' })).toBeTruthy();
    });

    /**
     * The one real difference from the popup's footer, and the thing a copy
     * would get wrong. You did not just finish registering a patient here, so
     * there is no dashboard to go back to — the X is the way out.
     */
    it('does not offer Back to Dashboard', () => {
      render(<PatientDetailScreen />);

      expect(screen.queryByRole('button', { name: 'Back to Dashboard' })).toBeNull();
      expect(screen.queryByText('Back to Dashboard')).toBeNull();
    });

    it('leaves Start Visit enabled', () => {
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });

      expect(startVisit.props.accessibilityState?.disabled).toBeFalsy();
    });

    it('opens Pregnancy Details when she has no open visit', () => {
      render(<PatientDetailScreen />);
      expect(mockOpenVisit).not.toHaveBeenCalled();

      fireEvent.press(screen.getByRole('button', { name: 'Start Visit' }));

      expect(mockOpenVisit).toHaveBeenCalledWith(PATIENT_UUID);
      expect(mockNavigate).toHaveBeenCalledWith('PregnancyDetails', { patientUuid: PATIENT_UUID });
      expect(mockGoBack).not.toHaveBeenCalled();
    });

    it('opens the Timeline when she has an open visit', () => {
      mockOpenVisit.mockReturnValue('visit-1');
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Start Visit' }));

      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith('Timeline');
    });

    it('reads Current Visit Timeline when she has an open visit', () => {
      mockUseOpenVisit.mockReturnValue('visit-1');
      render(<PatientDetailScreen />);

      expect(screen.getByRole('button', { name: 'Current Visit Timeline' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Start Visit' })).toBeNull();
    });

    it('asks for the open visit of the patient on the route', () => {
      render(<PatientDetailScreen />);

      expect(mockUseOpenVisit).toHaveBeenCalledWith(PATIENT_UUID);
    });
  });

  describe('a patient another nurse registered', () => {
    it.each([
      ['another nurse', OTHER_NURSE_UUID],
      ['nobody on record', null],
      ['an empty creator', ''],
    ])('locks Start Visit and hides Edit when she was registered by %s', (_, creator) => {
      ready(SUMMARY, null, creator);
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });
      expect(startVisit.props.accessibilityState?.disabled).toBe(true);

      fireEvent.press(startVisit);
      expect(mockOpenVisit).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();

      expect(screen.queryByRole('button', { name: 'Edit Personal Details' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Edit Address' })).toBeNull();
    });

    it.each([
      ['her user uuid, as the server writes it', NURSE_USER_UUID],
      ['her provider uuid, as registration here writes it', NURSE_UUID],
    ])('unlocks a patient whose creator is %s', (_, creator) => {
      ready(SUMMARY, null, creator);
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });
      expect(startVisit.props.accessibilityState?.disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Edit Personal Details' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Edit Address' })).toBeTruthy();
    });

    it('still unlocks by provider uuid when her user uuid cannot be read', () => {
      mockUseLoggedInUser.mockReturnValue(null);
      ready(SUMMARY, null, NURSE_UUID);
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });
      expect(startVisit.props.accessibilityState?.disabled).toBe(false);
    });

    it('matches the user uuid without minding case', () => {
      ready(SUMMARY, null, NURSE_USER_UUID.toUpperCase());
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });
      expect(startVisit.props.accessibilityState?.disabled).toBe(false);
    });

    it('matches the creator without minding case, as the legacy', () => {
      ready(SUMMARY, null, NURSE_UUID.toUpperCase());
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });
      expect(startVisit.props.accessibilityState?.disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Edit Personal Details' })).toBeTruthy();
    });

    it('keeps Start Visit off while she is still loading', () => {
      mockHook.mockReturnValue({ status: 'loading' });
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });
      expect(startVisit.props.accessibilityState?.disabled).toBe(true);
    });
  });

  // 4 -------------------------------------------------------------------------

  /**
   * One way off this screen, not the popup's two: back to where the profile was opened from.
   */
  describe('the close button', () => {
    it('is findable by its accessibility label', () => {
      render(<PatientDetailScreen />);

      expect(screen.getByLabelText('Close')).toBeTruthy();
    });

    it('goes back when it is tapped', () => {
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByLabelText('Close'));

      expect(mockGoBack).toHaveBeenCalledTimes(1);
      expect(mockPopTo).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });

  // 5 -------------------------------------------------------------------------

  describe('while the read is still running', () => {
    it('keeps the chrome up and draws no fields', () => {
      mockHook.mockReturnValue({ status: 'loading' });

      render(<PatientDetailScreen />);

      expect(screen.getByText('Patient Profile')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Start Visit' })).toBeTruthy();
      expect(screen.queryByText('Gender')).toBeNull();
      expect(screen.queryByText('Country')).toBeNull();
    });
  });

  // 6 -------------------------------------------------------------------------

  /**
   * A read that found nothing, or one that threw. Both arrive here as a ready
   * state with no row, and there is NO failure copy to assert.
   */
  describe('when the read came back with nothing', () => {
    it('keeps every label and leaves the dash beside it', () => {
      ready(null);

      render(<PatientDetailScreen />);

      [...PERSONAL_LABELS, ...ADDRESS_LABELS].forEach((label) => {
        expect(screen.getByText(label)).toBeTruthy();
      });

      // Twelve fields, plus the name on the identity card.
      expect(screen.getAllByText('—')).toHaveLength(13);
    });

    it('leaves the way off the screen working', () => {
      ready(null);

      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByLabelText('Close'));

      expect(mockGoBack).toHaveBeenCalledTimes(1);
    });
  });

  // 7 -------------------------------------------------------------------------

  describe('when the row is there', () => {
    it('renders all twelve values', () => {
      render(<PatientDetailScreen />);

      // The name is on the identity card as well as in the first field.
      expect(screen.getAllByText('Asha Patil')).toHaveLength(2);
      expect(screen.getByText('Female')).toBeTruthy();
      expect(screen.getByText('28 Apr 1998')).toBeTruthy();
      expect(screen.getByText('28')).toBeTruthy();
      expect(screen.getByText('9876543210')).toBeTruthy();
      expect(screen.getByText('9123456780')).toBeTruthy();
      expect(screen.getByText('India')).toBeTruthy();
      expect(screen.getByText('Maharashtra')).toBeTruthy();
      expect(screen.getByText('Pune')).toBeTruthy();
      expect(screen.getByText('Sinnar')).toBeTruthy();
      expect(screen.getByText('411038')).toBeTruthy();
      expect(screen.getByText('12 Market Road, Sinnar, Pune, Maharashtra, 411038')).toBeTruthy();
      expect(screen.queryByText('—')).toBeNull();
    });
  });

  // 8 -------------------------------------------------------------------------

  /**
   * The profile shows the OpenMRS id, the same as the popup.
   * The frame's `EZ-10461 · 24 years` is placeholder text — the `EZ-` prefix
   * is not the Ezazi Registration Number, and the age is dropped because it is
   * already a field two rows down.
   */
  describe('the ID line', () => {
    it('reads N/A when the patient has no openmrs_id yet', () => {
      render(<PatientDetailScreen />);

      expect(screen.getByText('N/A')).toBeTruthy();
    });

    it('reads the id once a push has filled it', () => {
      ready(SUMMARY, 'EZ-00412');

      render(<PatientDetailScreen />);

      expect(screen.getByText('ID-EZ-00412')).toBeTruthy();
      expect(screen.queryByText('N/A')).toBeNull();
    });
  });

  // 9 -------------------------------------------------------------------------

  describe('collapsing a section', () => {
    // Each card is controlled separately, so collapsing one must leave the
    // other where it was. That second half is what a shared flag would break.
    it('hides that card fields and leaves the other card alone', () => {
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByLabelText('Collapse Personal Details'));

      expect(screen.queryByText('Gender')).toBeNull();
      expect(screen.getByText('Country')).toBeTruthy();
    });

    it('shuts the address card on the first tap and opens it on the second', () => {
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByLabelText('Collapse Address'));

      expect(screen.getByLabelText('Expand Address').props.accessibilityState.expanded).toBe(false);
      ADDRESS_LABELS.forEach((label) => expect(screen.queryByText(label)).toBeNull());
      expect(screen.getByText('Gender')).toBeTruthy();

      fireEvent.press(screen.getByLabelText('Expand Address'));

      expect(screen.getByLabelText('Collapse Address').props.accessibilityState.expanded).toBe(true);
      ADDRESS_LABELS.forEach((label) => expect(screen.getByText(label)).toBeTruthy());
    });
  });

  // 10 ------------------------------------------------------------------------

  describe('the route param', () => {
    it('reads the patient off the uuid the route carries, and no other', () => {
      render(<PatientDetailScreen />);

      expect(mockHook).toHaveBeenCalledWith(PATIENT_UUID);
    });
  });

  describe('the Edit links', () => {
    const mockStartEditing = jest.fn();

    beforeEach(() => {
      // The real store, with startEditing swapped for a spy.
      useRegistrationDraftStore.setState({ startEditing: mockStartEditing });
    });

    it.each([
      ['Edit Personal Details', 'AddPatientPersonal'],
      ['Edit Address', 'AddPatientAddress'],
    ])('%s opens that section', (button, step) => {
      mockStartEditing.mockReturnValue(true);
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByRole('button', { name: button }));

      expect(mockStartEditing).toHaveBeenCalledWith(PATIENT_UUID, 'PatientProfile');
      expect(mockNavigate).toHaveBeenCalledWith(step);
    });

    it('says so and stays when the patient cannot be opened', () => {
      mockStartEditing.mockReturnValue(false);
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Edit Personal Details' }));

      expect(showToast).toHaveBeenCalledWith('Could not open this patient for editing.');
      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });

  describe('the photo', () => {
    it('puts the photo version on the picture', () => {
      const photoPath = `file:///document/patient-photos/${PATIENT_UUID}.jpg`;
      const photoVersion = '2026-12-08T10:00:00.000+0530';
      ready({ ...SUMMARY, photoPath, photoVersion });

      render(<PatientDetailScreen />);

      // A retake on an edit keeps the path; the version is what reloads it.
      const uri = screen.UNSAFE_getByType(Image).props.source.uri as string;
      expect(uri.endsWith(`?v=${encodeURIComponent(photoVersion)}`)).toBe(true);
    });
  });
});
