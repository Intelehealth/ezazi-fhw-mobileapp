import '@/core/i18n';
import type { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ProviderSummary } from '../../stores/useFacilityDoctors';
import { PregnancyDetailsDoctorList } from '../PregnancyDetailsDoctorList';

const DOCTORS: ProviderSummary[] = [
  {
    uuid: 'provider-1',
    identifier: null,
    given_name: 'Asha',
    family_name: 'Rao',
    role: 'doctor',
    useruuid: 'user-1',
  },
  {
    uuid: 'provider-2',
    identifier: null,
    given_name: 'Vikram',
    family_name: 'Shah',
    role: 'doctor',
    useruuid: 'user-2',
  },
];

const SEARCH = 'Search and select doctor';
const onSelect = jest.fn();
const onClose = jest.fn();

function renderList(props: Partial<ComponentProps<typeof PregnancyDetailsDoctorList>> = {}) {
  return render(
    <PregnancyDetailsDoctorList
      visible
      title="Select Primary Doctor"
      doctors={DOCTORS}
      selectedUuid=""
      onSelect={onSelect}
      onClose={onClose}
      {...props}
    />,
  );
}

describe('PregnancyDetailsDoctorList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the title and every doctor as "given family"', () => {
    renderList();

    expect(screen.getByText('Select Primary Doctor')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Asha Rao' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Vikram Shah' })).toBeTruthy();
  });

  it('narrows the rows as the user types, ignoring case and outer spaces', () => {
    renderList();

    fireEvent.changeText(screen.getByPlaceholderText(SEARCH), '  ASHA ');

    expect(screen.getByRole('button', { name: 'Asha Rao' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Vikram Shah' })).toBeNull();
  });

  it('says so when nothing matches', () => {
    renderList();

    fireEvent.changeText(screen.getByPlaceholderText(SEARCH), 'zzz');

    expect(screen.getByText('No doctors found')).toBeTruthy();
  });

  it('hands up the stored id and name of the tapped row', () => {
    renderList();

    fireEvent.press(screen.getByRole('button', { name: 'Vikram Shah' }));

    expect(onSelect).toHaveBeenCalledWith('user-2', 'Vikram Shah');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('marks the picked row only', () => {
    renderList({ selectedUuid: 'user-2' });

    expect(
      screen.getByRole('button', { name: 'Vikram Shah' }).props.accessibilityState.selected,
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'Asha Rao' }).props.accessibilityState.selected).toBe(
      false,
    );
  });

  it('closes from the X and forgets the search', () => {
    renderList();
    fireEvent.changeText(screen.getByPlaceholderText(SEARCH), 'asha');

    fireEvent.press(screen.getByRole('button', { name: 'Close doctor list' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Vikram Shah' })).toBeTruthy();
  });

  it('renders nothing while it is not visible', () => {
    renderList({ visible: false });

    expect(screen.queryByText('Select Primary Doctor')).toBeNull();
  });

  describe('the Not Applicable row', () => {
    const NA = 'Not Applicable';

    it('is left out unless asked for', () => {
      renderList();

      expect(screen.queryByRole('button', { name: NA })).toBeNull();
    });

    it('comes first when asked for', () => {
      renderList({ showNotApplicable: true });

      const names = screen
        .getAllByRole('button')
        .map((button) => button.props.accessibilityLabel as string);
      expect(names.indexOf(NA)).toBeGreaterThanOrEqual(0);
      expect(names.indexOf(NA)).toBeLessThan(names.indexOf('Asha Rao'));
    });

    it('hands up NA and Not Applicable', () => {
      renderList({ showNotApplicable: true });

      fireEvent.press(screen.getByRole('button', { name: NA }));

      expect(onSelect).toHaveBeenCalledWith('NA', 'Not Applicable');
    });

    it('is marked when the secondary is Not Applicable', () => {
      renderList({ showNotApplicable: true, selectedUuid: 'NA' });

      expect(screen.getByRole('button', { name: NA }).props.accessibilityState.selected).toBe(true);
    });

    it('is searched like any other row', () => {
      renderList({ showNotApplicable: true });

      fireEvent.changeText(screen.getByPlaceholderText(SEARCH), 'asha');

      expect(screen.queryByRole('button', { name: NA })).toBeNull();
    });
  });
});
