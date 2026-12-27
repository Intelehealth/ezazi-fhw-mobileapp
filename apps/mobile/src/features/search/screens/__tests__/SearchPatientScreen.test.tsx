import '@/core/i18n';
import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PatientListItem, SearchPatientTab } from '../../domain/searchPatient.types';
import { useSearchPatientLists } from '../../stores/useSearchPatientLists';
import { SearchPatientScreen } from '../SearchPatientScreen';

// The screen calls useNavigation for its one way out. Same shape as
// PatientDetailScreen.test.tsx:17-21.
const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
// The route's params: none by default, as when nothing asks for a tab.
let mockRouteParams: { tab?: SearchPatientTab } | undefined;

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate }),
  useRoute: () => ({ params: mockRouteParams }),
}));

// The two reads are the hook's job and it has its own test. What this file
// pins is what the screen DOES with the rows it is handed.
jest.mock('../../stores/useSearchPatientLists', () => ({
  useSearchPatientLists: jest.fn(),
}));

// The demo states are display-only and have their own removal step. Pass the
// rows straight through, so the cases below still see what they feed in.
jest.mock('../../domain/demoStates', () => ({
  demoAll: (all: unknown) => all,
  demoOngoing: (ongoing: unknown) => ongoing,
}));

const mockLists = useSearchPatientLists as jest.Mock;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PRIYA_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const MEERA_UUID = '91b2d4c7-5e8a-4f31-b06d-7c2a9e5f1834';

const PRIYA: PatientListItem = {
  uuid: PRIYA_UUID,
  name: 'Priya Jadhav',
  meta: 'ID-EZ-10488 · 28 yrs',
  search: { firstName: 'Priya', middleName: '', lastName: 'Jadhav', openmrsId: 'EZ-10488' },
};

const MEERA: PatientListItem = {
  uuid: MEERA_UUID,
  name: 'Meera Patil',
  meta: 'N/A',
  search: { firstName: 'Meera', middleName: '', lastName: 'Patil', openmrsId: '' },
};

describe('SearchPatientScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // A bare jest.fn() returns undefined, and the screen reads `.status` off
    // it on the first line, so every case needs a value.
    mockLists.mockReturnValue({ status: 'ready', all: [], ongoing: [] });
    mockRouteParams = undefined;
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

  // Ongoing Visits is the default too, so only the other tab shows the param is read.
  it('starts on the tab the route asks for', () => {
    mockRouteParams = { tab: 'AllPatients' };
    render(<SearchPatientScreen />);

    const [, all] = screen.getAllByRole('tab');

    expect(all.props.accessibilityState).toEqual({ selected: true });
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

  // The pager draws pages in tab order: the first name is Ongoing Visits, the
  // second All Patients. That pins each list to its own page.
  it('puts each list on its own page', () => {
    mockLists.mockReturnValue({ status: 'ready', all: [MEERA], ongoing: [PRIYA] });

    render(<SearchPatientScreen />);

    const names = screen
      .getAllByText(/Priya Jadhav|Meera Patil/)
      .map((node) => node.props.children);

    expect(names).toEqual(['Priya Jadhav', 'Meera Patil']);
  });

  // Typing on one tab filters that tab only. The second TextInput is the All
  // Patients box, the second page in tab order.
  it('filters each tab by its own search text', () => {
    mockLists.mockReturnValue({ status: 'ready', all: [PRIYA, MEERA], ongoing: [PRIYA, MEERA] });

    render(<SearchPatientScreen />);

    const [, allInput] = screen.UNSAFE_getAllByType(TextInput);
    fireEvent.changeText(allInput, 'priya');

    // Priya is on both pages; Meera is left on the Ongoing page only.
    expect(screen.getAllByText('Priya Jadhav')).toHaveLength(2);
    expect(screen.getAllByText('Meera Patil')).toHaveLength(1);
  });

  // The count on a tab is what that tab is showing, not how many rows the
  // database holds.
  it('counts the rows each tab is showing, after its own search', () => {
    mockLists.mockReturnValue({ status: 'ready', all: [PRIYA, MEERA], ongoing: [PRIYA] });

    render(<SearchPatientScreen />);

    expect(screen.getByText('Ongoing Visits (1)')).toBeTruthy();
    expect(screen.getByText('All Patients (2)')).toBeTruthy();

    const [, allInput] = screen.UNSAFE_getAllByType(TextInput);
    fireEvent.changeText(allInput, 'priya');

    expect(screen.getByText('All Patients (1)')).toBeTruthy();
    // The other tab's count is untouched.
    expect(screen.getByText('Ongoing Visits (1)')).toBeTruthy();
  });

  it('opens that patient when a card is tapped', () => {
    mockLists.mockReturnValue({ status: 'ready', all: [PRIYA], ongoing: [] });

    render(<SearchPatientScreen />);

    fireEvent.press(screen.getByText('Priya Jadhav'));

    expect(mockNavigate).toHaveBeenCalledWith('PatientProfile', { patientUuid: PRIYA_UUID });
  });

  it('draws no rows while the lists are still loading', () => {
    mockLists.mockReturnValue({ status: 'loading' });

    render(<SearchPatientScreen />);

    expect(screen.queryByText('Priya Jadhav')).toBeNull();
    expect(screen.queryByText('Meera Patil')).toBeNull();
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
