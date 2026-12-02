import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PatientDetailScreen } from '../PatientDetailScreen';

// The screen calls useNavigation for its two ways out. Same shape as
// PatientAddressInfoScreen.test.tsx.
const mockNavigate = jest.fn();
const mockPopTo = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, popTo: mockPopTo }),
}));

/**
 * Part A, plus the two ways off the screen.
 *
 * The screen renders bare: `render(<PatientDetailScreen />)`, no container and
 * no props. There is still no store and no route param behind it — every value
 * on screen is a literal, and the tests that assert real patient data arrive
 * with the read path that supplies it.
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

describe('PatientDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // 1 -------------------------------------------------------------------------

  describe('the header', () => {
    it('renders the title and the subtitle', () => {
      render(<PatientDetailScreen />);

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

    // The shouting is a style, so a translation never has to ship uppercased.
    it('keeps the labels in the case the string table stores them', () => {
      render(<PatientDetailScreen />);

      expect(screen.queryByText('MOBILE NUMBER')).toBeNull();
      expect(screen.queryByText('POSTAL CODE')).toBeNull();
    });
  });

  // 3 -------------------------------------------------------------------------

  describe('the footer', () => {
    it('offers Back to Dashboard and Start Visit', () => {
      render(<PatientDetailScreen />);

      expect(screen.getByRole('button', { name: 'Back to Dashboard' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Start Visit' })).toBeTruthy();
    });

    /**
     * Decision 1 of the plan. There is no visit route, no visit screen and no
     * visit repository, and Start Visit still renders the way the frame draws
     * it — it is simply not plugged into anything yet. A disabled button here
     * would be a half-built state that outlives the gap.
     */
    it('leaves Start Visit enabled', () => {
      render(<PatientDetailScreen />);

      const startVisit = screen.getByRole('button', { name: 'Start Visit' });

      expect(startVisit.props.accessibilityState?.disabled).toBeFalsy();
    });
  });

  // 4 -------------------------------------------------------------------------

  describe('the close button', () => {
    it('is findable by its accessibility label', () => {
      render(<PatientDetailScreen />);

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
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByLabelText('Close'));

      expect(mockPopTo).toHaveBeenCalledWith('Home');
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('leaves for Home when Back to Dashboard is tapped', () => {
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Back to Dashboard' }));

      expect(mockPopTo).toHaveBeenCalledWith('Home');
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    // Decision 1 of the plan, and the reason it is not a disabled button: it
    // renders normally and simply has nowhere to go yet.
    it('goes nowhere when Start Visit is tapped', () => {
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Start Visit' }));

      expect(mockPopTo).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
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
      render(<PatientDetailScreen />);

      expect(screen.getByText('Gender')).toBeTruthy();

      fireEvent.press(screen.getByLabelText('Collapse Personal Details'));

      expect(screen.queryByText('Gender')).toBeNull();
      expect(screen.queryByText('Date of Birth')).toBeNull();
      expect(screen.getByText('Country')).toBeTruthy();
    });

    it('brings every field back when the card is expanded again', () => {
      render(<PatientDetailScreen />);

      fireEvent.press(screen.getByLabelText('Collapse Personal Details'));
      fireEvent.press(screen.getByLabelText('Expand Personal Details'));

      PERSONAL_LABELS.forEach((label) => {
        expect(screen.getByText(label)).toBeTruthy();
      });
    });
  });
});
