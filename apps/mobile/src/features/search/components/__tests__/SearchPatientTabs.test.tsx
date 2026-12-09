import { fireEvent, render, screen } from '@testing-library/react-native';
import { SearchPatientTabs } from '../SearchPatientTabs';

const onSelect = jest.fn();

const ONGOING = 'Ongoing Visits (0)';
const ALL = 'All Patients (0)';

/** Both labels arrive ready, so the test writes them itself. */
const renderTabs = (active: 'OngoingVisits' | 'AllPatients' = 'OngoingVisits') =>
  render(
    <SearchPatientTabs
      active={active}
      ongoingVisitsLabel={ONGOING}
      allPatientsLabel={ALL}
      onSelect={onSelect}
    />,
  );

describe('SearchPatientTabs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows both labels as they are given', () => {
    renderTabs();

    expect(screen.getByText(ONGOING)).toBeTruthy();
    expect(screen.getByText(ALL)).toBeTruthy();
  });

  it('reports the tab that was pressed', () => {
    renderTabs();

    fireEvent.press(screen.getByText(ALL));

    expect(onSelect).toHaveBeenCalledWith('AllPatients');
  });

  // The row holds no state of its own: `active` is what marks a tab, and the
  // screen owns it, so a tap and a swipe can move the same one value.
  it('marks the active tab as selected', () => {
    renderTabs('AllPatients');

    const [ongoing, all] = screen.getAllByRole('tab');

    expect(all.props.accessibilityState).toEqual({ selected: true });
    expect(ongoing.props.accessibilityState).toEqual({ selected: false });
  });
});
