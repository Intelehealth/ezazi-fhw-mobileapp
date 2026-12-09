import '@/core/i18n';
import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SearchPatientScreen } from '../SearchPatientScreen';

// The screen calls useNavigation for its one way out. Same shape as
// PatientDetailScreen.test.tsx:17-21.
const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate }),
}));

describe('SearchPatientScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // The strings are the stored ones, not the keys: this file loads i18n
  // because jest.setup.js does not.
  it('shows the header', () => {
    render(<SearchPatientScreen />);

    expect(screen.getByText('Patients')).toBeTruthy();
    expect(
      screen.getByText('Find and manage patients across different stages of care.'),
    ).toBeTruthy();
  });

  it('goes back when the back button is pressed', () => {
    render(<SearchPatientScreen />);

    fireEvent.press(screen.getByLabelText('Go back'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  // The screen owns which tab is active — the tabs row only reports a tap.
  it('starts on Ongoing Visits', () => {
    render(<SearchPatientScreen />);

    const [ongoing] = screen.getAllByRole('tab');

    expect(ongoing.props.accessibilityState).toEqual({ selected: true });
  });

  it('moves the active tab when the other one is pressed', () => {
    render(<SearchPatientScreen />);

    fireEvent.press(screen.getByText('All Patients (0)'));

    const [, all] = screen.getAllByRole('tab');

    expect(all.props.accessibilityState).toEqual({ selected: true });
  });

  // Two pages, so two search boxes: each tab has its own, and neither page
  // shares the other's.
  it('draws one page per tab, each with its own search box', () => {
    render(<SearchPatientScreen />);

    expect(screen.UNSAFE_getAllByType(TextInput)).toHaveLength(2);
  });

  // Typing on one tab must not change what the other tab is showing — each
  // keeps its own text while the pager moves between them.
  it('keeps the search text of each tab to itself', () => {
    render(<SearchPatientScreen />);

    const [ongoingInput] = screen.UNSAFE_getAllByType(TextInput);
    fireEvent.changeText(ongoingInput, 'Pri');

    const [ongoing, all] = screen.UNSAFE_getAllByType(TextInput);

    expect(ongoing.props.value).toBe('Pri');
    expect(all.props.value).toBe('');
  });

  // The pager is measured first: without a width, there is no offset to
  // scroll to, which is the state the screen starts in.
  it('moves the tab when a tab is tapped on a measured pager', () => {
    render(<SearchPatientScreen />);

    fireEvent(screen.getByTestId('search-patient-pager'), 'layout', {
      nativeEvent: { layout: { width: 400, height: 800 } },
    });

    fireEvent.press(screen.getByText('All Patients (0)'));

    const [, all] = screen.getAllByRole('tab');

    expect(all.props.accessibilityState).toEqual({ selected: true });
  });

  // A swipe and a tap move the same one piece of state, so the line under the
  // tabs follows the page either way.
  it('moves the tab when the pager is swiped', () => {
    render(<SearchPatientScreen />);

    const pager = screen.getByTestId('search-patient-pager');

    fireEvent(pager, 'layout', { nativeEvent: { layout: { width: 400, height: 800 } } });
    fireEvent(pager, 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: 400, y: 0 } } });

    const [, all] = screen.getAllByRole('tab');

    expect(all.props.accessibilityState).toEqual({ selected: true });
  });
});
