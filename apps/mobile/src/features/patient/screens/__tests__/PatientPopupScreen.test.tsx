import '@/core/i18n';
import { Image } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { showToast } from '@/core/utils/toast';
import { useRegistrationDraftStore } from '../../stores/registrationDraft.store';
import { PatientPopupScreen } from '../PatientPopupScreen';
import {
  useRegisteredPatient,
  type RegisteredPatientSummary,
} from '../../stores/useRegisteredPatient';
import { findOpenVisitUuid, useOpenVisitUuid } from '../../stores/openVisit';

// The screen calls useNavigation for its two ways out. Same shape as
// PatientAddressInfoScreen.test.tsx.
const mockNavigate = jest.fn();
const mockPopTo = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, popTo: mockPopTo }),
  useRoute: () => ({ params: { patientUuid: PATIENT_UUID } }),
}));

// The read is the hook’s job and it has its own test. What this file pins
// is what the screen DOES with each state the hook can report.
jest.mock('../../stores/useRegisteredPatient', () => ({
  useRegisteredPatient: jest.fn(),
}));

// Start Visit's tap-time read. Its own test covers the database side.
jest.mock('../../stores/openVisit', () => ({
  findOpenVisitUuid: jest.fn(),
  useOpenVisitUuid: jest.fn(),
}));

// Without this the real toast does nothing under jest, and "toast shown"
// cannot be asserted.
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));

const mockHook = useRegisteredPatient as jest.MockedFunction<typeof useRegisteredPatient>;
const mockOpenVisit = findOpenVisitUuid as jest.MockedFunction<typeof findOpenVisitUuid>;
const mockUseOpenVisit = useOpenVisitUuid as jest.MockedFunction<typeof useOpenVisitUuid>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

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

const ready = (patient: RegisteredPatientSummary | null, patientId: string | null = null) =>
  mockHook.mockReturnValue({ status: 'ready', patient, patientId, creatorUuid: null });

/**
 * What the popup draws, plus the two ways off the screen.
 *
 * The screen renders bare: `render(<PatientPopupScreen />)`, no container and
 * no props. The uuid comes off a mocked route and every value off a mocked
 * hook, so each of the two states it can report goes on screen directly.
 *
 * Labels are stored title case and uppercased by `textTransform`, which is a
 * style. The rendered tree still carries the string table's own casing, so
 * that is what these assert against.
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

/** The address card's, minus the full-width ADDRESS — see test 2. */
const ADDRESS_LABELS = [
  'Country',
  'Province/State',
  'District',
  'Village/Town/City',
  'Postal Code',
];

describe('PatientPopupScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Most cases are about the laid-out screen rather than about the read, so
    // the default is a filled row. The cases that care say so themselves.
    ready(SUMMARY);
    mockOpenVisit.mockReturnValue(null);
    mockUseOpenVisit.mockReturnValue(null);
  });

  // 1 -------------------------------------------------------------------------

  describe('the header', () => {
    it('renders the title and the subtitle', () => {
      render(<PatientPopupScreen />);

      expect(screen.getByText('Patient Registered Successfully')).toBeTruthy();
      expect(
        screen.getByText(
          'Patient details have been saved. Review the information or start a visit.',
        ),
      ).toBeTruthy();
    });
  });

  // 2 -------------------------------------------------------------------------

  describe('the twelve field labels', () => {
    it.each([...PERSONAL_LABELS, ...ADDRESS_LABELS])('renders %s', (label) => {
      render(<PatientPopupScreen />);

      expect(screen.getByText(label)).toBeTruthy();
    });

    /**
     * The twelfth. `patientDetail.fullAddress` and `patient.address.title` are
     * both "Address", so the section heading and the full-width field share a
     * string and `getByText` would find two nodes and throw. Asserting the
     * count is what keeps this honest — drop either one and it fails.
     */
    it('renders Address twice: the section heading and the full-width field', () => {
      render(<PatientPopupScreen />);

      expect(screen.getAllByText('Address')).toHaveLength(2);
    });

    // The shouting is a style, so a translation never has to ship uppercased.
    it('keeps the labels in the case the string table stores them', () => {
      render(<PatientPopupScreen />);

      expect(screen.queryByText('MOBILE NUMBER')).toBeNull();
      expect(screen.queryByText('POSTAL CODE')).toBeNull();
    });
  });

  // 3 -------------------------------------------------------------------------

  describe('the footer', () => {
    it('offers Back to Dashboard and Start Visit', () => {
      render(<PatientPopupScreen />);

      expect(screen.getByRole('button', { name: 'Back to Dashboard' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Start Visit' })).toBeTruthy();
    });

    /**
     * Start Visit stays enabled: it renders the way the frame draws it, and it
     * always has somewhere to go.
     */
    it('leaves Start Visit enabled', () => {
      render(<PatientPopupScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });

      expect(startVisit.props.accessibilityState?.disabled).toBeFalsy();
    });
  });

  // 4 -------------------------------------------------------------------------

  describe('the close button', () => {
    it('is findable by its accessibility label', () => {
      render(<PatientPopupScreen />);

      expect(screen.getByLabelText('Close')).toBeTruthy();
    });
  });

  // 4b ------------------------------------------------------------------------

  /**
   * Two controls, one destination, exactly as the frame draws them. `popTo`
   * and not `navigate` is the whole point: tripwire 6 — navigate() behaves
   * like push() in nav v7, so it would stack a second Home behind the first.
   */
  describe('the two ways out', () => {
    it('leaves for Home when the close button is tapped', () => {
      render(<PatientPopupScreen />);

      fireEvent.press(screen.getByLabelText('Close'));

      expect(mockPopTo).toHaveBeenCalledWith('Home');
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('leaves for Home when Back to Dashboard is tapped', () => {
      render(<PatientPopupScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Back to Dashboard' }));

      expect(mockPopTo).toHaveBeenCalledWith('Home');
      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });

  // 4c ------------------------------------------------------------------------

  /** Where Start Visit goes depends on whether she has an open visit. */
  describe('Start Visit', () => {
    it('opens Pregnancy Details when she has no open visit', () => {
      render(<PatientPopupScreen />);
      // Read at the tap, not at render: a visit can open while the screen is up.
      expect(mockOpenVisit).not.toHaveBeenCalled();

      fireEvent.press(screen.getByRole('button', { name: 'Start Visit' }));

      expect(mockOpenVisit).toHaveBeenCalledWith(PATIENT_UUID);
      expect(mockNavigate).toHaveBeenCalledWith('PregnancyDetails', { patientUuid: PATIENT_UUID });
      expect(mockPopTo).not.toHaveBeenCalled();
    });

    it('opens the Timeline when she has an open visit', () => {
      mockOpenVisit.mockReturnValue('visit-1');
      render(<PatientPopupScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Start Visit' }));

      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith('Timeline', { visitUuid: 'visit-1' });
    });

    it('reads Current Visit Timeline when she has an open visit', () => {
      mockUseOpenVisit.mockReturnValue('visit-1');
      render(<PatientPopupScreen />);

      expect(screen.getByRole('button', { name: 'Current Visit Timeline' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Start Visit' })).toBeNull();
    });

    it('asks for the open visit of the patient on the route', () => {
      render(<PatientPopupScreen />);

      expect(mockUseOpenVisit).toHaveBeenCalledWith(PATIENT_UUID);
    });
  });

  // 5 -------------------------------------------------------------------------

  describe('collapsing a section', () => {
    /**
     * Both cards start open because the frame draws both open, and each is
     * controlled separately — so collapsing one must leave the other where it
     * was. That second half is the part a shared flag would break.
     */
    it('hides that card fields and leaves the other card alone', () => {
      render(<PatientPopupScreen />);

      expect(screen.getByText('Gender')).toBeTruthy();

      fireEvent.press(screen.getByLabelText('Collapse Personal Details'));

      expect(screen.queryByText('Gender')).toBeNull();
      expect(screen.queryByText('Date of Birth')).toBeNull();
      expect(screen.getByText('Country')).toBeTruthy();
    });

    it('brings every field back when the card is expanded again', () => {
      render(<PatientPopupScreen />);

      fireEvent.press(screen.getByLabelText('Collapse Personal Details'));
      fireEvent.press(screen.getByLabelText('Expand Personal Details'));

      PERSONAL_LABELS.forEach((label) => {
        expect(screen.getByText(label)).toBeTruthy();
      });
    });

    it('shuts the address card on the first tap and opens it on the second', () => {
      render(<PatientPopupScreen />);

      fireEvent.press(screen.getByLabelText('Collapse Address'));

      expect(screen.getByLabelText('Expand Address').props.accessibilityState.expanded).toBe(false);
      ADDRESS_LABELS.forEach((label) => expect(screen.queryByText(label)).toBeNull());
      expect(screen.getByText('Gender')).toBeTruthy();

      fireEvent.press(screen.getByLabelText('Expand Address'));

      expect(screen.getByLabelText('Collapse Address').props.accessibilityState.expanded).toBe(true);
      ADDRESS_LABELS.forEach((label) => expect(screen.getByText(label)).toBeTruthy());
    });
  });
  // 6 -------------------------------------------------------------------------

  describe('while the read is still running', () => {
    it('keeps the chrome up and draws no fields', () => {
      mockHook.mockReturnValue({ status: 'loading' });

      render(<PatientPopupScreen />);

      // The patient IS saved, so the heading saying so is true before the row
      // comes back. A spinner goes where the cards go; a blank screen does not.
      expect(screen.getByText('Patient Registered Successfully')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Back to Dashboard' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Start Visit' })).toBeTruthy();
      expect(screen.queryByText('Gender')).toBeNull();
      expect(screen.queryByText('Country')).toBeNull();
    });
  });

  // 7 -------------------------------------------------------------------------

  /**
   * A read that found nothing, or one that threw. Both arrive here as a ready
   * state with no row, and there is NO failure copy to assert — the title is a
   * heading, so there is nothing for a failure to contradict.
   */
  describe('when the read came back with nothing', () => {
    it('keeps every label and leaves the dash beside it', () => {
      ready(null);

      render(<PatientPopupScreen />);

      [...PERSONAL_LABELS, ...ADDRESS_LABELS].forEach((label) => {
        expect(screen.getByText(label)).toBeTruthy();
      });

      // Twelve fields, plus the name on the identity card.
      expect(screen.getAllByText('—')).toHaveLength(13);
    });

    it('leaves both ways off the screen working', () => {
      ready(null);

      render(<PatientPopupScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Back to Dashboard' }));
      expect(mockPopTo).toHaveBeenCalledWith('Home');

      mockPopTo.mockClear();

      fireEvent.press(screen.getByLabelText('Close'));
      expect(mockPopTo).toHaveBeenCalledWith('Home');
    });

    /**
     * The footer is rendered outside the loading branch and outside the row,
     * so both of its buttons are live whatever the read did. Start Visit is
     * the one that would be easy to gate on `row === null` later, and every
     * other case that touches it runs against a row that loaded — so without
     * this one, gating it would leave the whole file green.
     */
    it('leaves Start Visit live as well, with no row behind it', () => {
      ready(null);

      render(<PatientPopupScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });
      expect(startVisit.props.accessibilityState?.disabled).toBeFalsy();

      fireEvent.press(startVisit);

      expect(mockNavigate).toHaveBeenCalledWith('PregnancyDetails', { patientUuid: PATIENT_UUID });
    });
  });

  // 8 -------------------------------------------------------------------------

  describe('when the row is there', () => {
    it('renders all twelve values', () => {
      render(<PatientPopupScreen />);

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

    /**
     * Arpan, 2026-12-06, looking at a real patient on a device: a label with
     * nothing under it reads as a rendering fault, not as "this patient has no
     * postal code". The dash is the same mark the no-row case uses, on purpose
     * - a reader cannot tell the two apart anyway and does not need to.
     *
     * This replaces a case that asserted the opposite. Postal code and both
     * address lines are optional on the form, so this is the common path, not
     * an edge one.
     */
    it('renders a dash for a value the user left empty', () => {
      ready({ ...SUMMARY, alternateMobileNumber: '', postalCode: '' });

      render(<PatientPopupScreen />);

      expect(screen.getAllByText('—')).toHaveLength(2);
    });

    // An age of '0' is a newborn, not a missing value, and it must not be
    // swallowed by the empty check.
    it('keeps a zero age rather than treating it as empty', () => {
      ready({ ...SUMMARY, age: '0' });

      render(<PatientPopupScreen />);

      expect(screen.getByText('0')).toBeTruthy();
      expect(screen.queryByText('—')).toBeNull();
    });
  });

  // 9 -------------------------------------------------------------------------

  describe('the ID line', () => {
    it('reads N/A while the read is running', () => {
      mockHook.mockReturnValue({ status: 'loading' });

      render(<PatientPopupScreen />);

      expect(screen.getByText('N/A')).toBeTruthy();
    });

    it('reads N/A when the patient has no openmrs_id yet', () => {
      render(<PatientPopupScreen />);

      // Nothing writes openmrs_id until the push orchestrator lands, so this
      // is what the screen shows today.
      expect(screen.getByText('N/A')).toBeTruthy();
    });

    // 10 ---------------------------------------------------------------------

    it('reads the id once a push has filled it', () => {
      ready(SUMMARY, 'EZ-00412');

      render(<PatientPopupScreen />);

      expect(screen.getByText('ID-EZ-00412')).toBeTruthy();
      expect(screen.queryByText('N/A')).toBeNull();
    });
  });

  // 14 ------------------------------------------------------------------------

  describe('the route param', () => {
    it('reads the patient off the uuid the route carries, and no other', () => {
      render(<PatientPopupScreen />);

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
      render(<PatientPopupScreen />);

      fireEvent.press(screen.getByRole('button', { name: button }));

      expect(mockStartEditing).toHaveBeenCalledWith(PATIENT_UUID, 'PatientRegistered');
      expect(mockNavigate).toHaveBeenCalledWith(step);
    });

    it('says so and stays when the patient cannot be opened', () => {
      mockStartEditing.mockReturnValue(false);
      render(<PatientPopupScreen />);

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

      render(<PatientPopupScreen />);

      // A retake on an edit keeps the path; the version is what reloads it.
      const uri = screen.UNSAFE_getByType(Image).props.source.uri as string;
      expect(uri.endsWith(`?v=${encodeURIComponent(photoVersion)}`)).toBe(true);
    });
  });
});
