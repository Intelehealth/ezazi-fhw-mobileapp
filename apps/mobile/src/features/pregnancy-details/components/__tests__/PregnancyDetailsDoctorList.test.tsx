import '@/core/i18n';
import type { ComponentProps } from 'react';
import { ScrollView } from 'react-native';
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

const onSelect = jest.fn();

function renderList(props: Partial<ComponentProps<typeof PregnancyDetailsDoctorList>> = {}) {
  return render(
    <PregnancyDetailsDoctorList
      doctors={DOCTORS}
      query=""
      selectedUuid=""
      onSelect={onSelect}
      {...props}
    />,
  );
}

describe('PregnancyDetailsDoctorList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows every doctor as "given family" while nothing is typed', () => {
    renderList();

    expect(screen.getByRole('button', { name: 'Asha Rao' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Vikram Shah' })).toBeTruthy();
  });

  it('narrows the rows to what is typed, ignoring case and outer spaces', () => {
    renderList({ query: '  ASHA ' });

    expect(screen.getByRole('button', { name: 'Asha Rao' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Vikram Shah' })).toBeNull();
  });

  it('says so when nothing matches', () => {
    renderList({ query: 'zzz' });

    expect(screen.getByText('No doctors found')).toBeTruthy();
  });

  it('hands up the stored id and name of the tapped row', () => {
    renderList();

    fireEvent.press(screen.getByRole('button', { name: 'Vikram Shah' }));

    expect(onSelect).toHaveBeenCalledWith('user-2', 'Vikram Shah');
  });

  it('builds the row like the legacy when the given name and user id are missing', () => {
    renderList({
      doctors: [
        {
          uuid: 'provider-3',
          identifier: null,
          given_name: null,
          family_name: 'Rao',
          role: 'doctor',
          useruuid: null,
        },
      ],
    });

    fireEvent.press(screen.getByRole('button', { name: ' Rao' }));

    expect(onSelect).toHaveBeenCalledWith('', ' Rao');
  });

  it('scrolls inside the step and keeps a row tap while the keyboard is up', () => {
    renderList();

    const list = screen.UNSAFE_getByType(ScrollView);
    expect(list.props.nestedScrollEnabled).toBe(true);
    expect(list.props.keyboardShouldPersistTaps).toBe('handled');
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
      expect(names.indexOf(NA)).toBe(0);
      expect(names.indexOf('Asha Rao')).toBeGreaterThan(0);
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
      renderList({ showNotApplicable: true, query: 'asha' });

      expect(screen.queryByRole('button', { name: NA })).toBeNull();
    });
  });
});
