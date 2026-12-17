import '@/core/i18n';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import type { ProviderSummary } from '../../stores/useFacilityDoctors';
import { AltArrowDownIcon } from '../icons/AltArrowDownIcon';
import { MagnifierIcon } from '../icons/MagnifierIcon';
import { PregnancyDetailsDoctorField } from '../PregnancyDetailsDoctorField';
import { DOCTOR_LIST_GAP } from '../PregnancyDetailsDoctorList';
import { pregnancyDetailsColors } from '../pregnancyDetailsColors';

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

const LABEL = 'Primary doctor';
const PLACEHOLDER = 'Search and select doctor';
const TOGGLE = 'Show doctors';
const onSelect = jest.fn();
const onBlockedPress = jest.fn();
const onOpenChange = jest.fn();

function renderField(props: Partial<ComponentProps<typeof PregnancyDetailsDoctorField>> = {}) {
  return render(
    <PregnancyDetailsDoctorField
      label={LABEL}
      doctors={DOCTORS}
      selectedUuid=""
      selectedName=""
      onSelect={onSelect}
      onOpenChange={onOpenChange}
      {...props}
    />,
  );
}

const searchBox = () => screen.getByPlaceholderText(PLACEHOLDER);

describe('PregnancyDetailsDoctorField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the placeholder with no pick, and the picked name with one', () => {
    renderField();
    expect(searchBox().props.value).toBe('');

    screen.unmount();
    renderField({ selectedName: 'Asha Rao' });
    expect(searchBox().props.value).toBe('Asha Rao');
  });

  it('draws a dark magnifier on the left and a grey chevron on the right', () => {
    renderField();

    expect(screen.UNSAFE_getByType(MagnifierIcon).props.color).toBe(colors.primaryTextFigma);
    expect(screen.UNSAFE_getByType(AltArrowDownIcon).props.color).toBe(
      pregnancyDetailsColors.doctorChevron,
    );
  });

  it('keeps the list shut until the box is used', () => {
    renderField();

    expect(screen.queryByRole('button', { name: 'Asha Rao' })).toBeNull();
  });

  it('opens every doctor when the box is focused, and says so', () => {
    renderField();

    fireEvent(searchBox(), 'focus');

    expect(screen.getByRole('button', { name: 'Asha Rao' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Vikram Shah' })).toBeTruthy();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('narrows the list as she types, ignoring case and outer spaces', () => {
    renderField();
    fireEvent(searchBox(), 'focus');

    fireEvent.changeText(searchBox(), '  VIK ');

    expect(screen.getByRole('button', { name: 'Vikram Shah' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Asha Rao' })).toBeNull();
  });

  it('stores nothing while she types', () => {
    renderField();
    fireEvent(searchBox(), 'focus');

    fireEvent.changeText(searchBox(), 'Asha Rao');

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('hands up the tapped doctor and shuts the list', () => {
    renderField();
    fireEvent(searchBox(), 'focus');

    fireEvent.press(screen.getByRole('button', { name: 'Vikram Shah' }));

    expect(onSelect).toHaveBeenCalledWith('user-2', 'Vikram Shah');
    expect(screen.queryByRole('button', { name: 'Asha Rao' })).toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('shows the picked name again when she leaves without a pick', () => {
    renderField({ selectedName: 'Asha Rao' });
    fireEvent(searchBox(), 'focus');
    fireEvent.changeText(searchBox(), 'vik');
    expect(searchBox().props.value).toBe('vik');

    fireEvent(searchBox(), 'blur');

    expect(searchBox().props.value).toBe('Asha Rao');
    expect(screen.queryByRole('button', { name: 'Vikram Shah' })).toBeNull();
  });

  it('opens and shuts from the chevron', () => {
    renderField();

    fireEvent.press(screen.getByRole('button', { name: TOGGLE }));
    expect(screen.getByRole('button', { name: 'Asha Rao' })).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: TOGGLE }));
    expect(screen.queryByRole('button', { name: 'Asha Rao' })).toBeNull();
  });

  it('tells a screen reader whether the list is open', () => {
    renderField();
    const toggle = () => screen.getByRole('button', { name: TOGGLE });
    expect(toggle().props.accessibilityState?.expanded).toBe(false);

    fireEvent.press(toggle());

    expect(toggle().props.accessibilityState?.expanded).toBe(true);
  });

  it('places the list just under the box, by the shared gap', () => {
    renderField();
    fireEvent(searchBox(), 'focus');

    const dropdown = screen
      .UNSAFE_getAllByType(View)
      .find((node) => StyleSheet.flatten(node.props.style)?.position === 'absolute');
    expect(StyleSheet.flatten(dropdown?.props.style)).toMatchObject({
      top: '100%',
      marginTop: DOCTOR_LIST_GAP,
    });
  });

  it('opens again when she types after shutting it from the chevron', () => {
    renderField();
    fireEvent(searchBox(), 'focus');
    fireEvent.press(screen.getByRole('button', { name: TOGGLE }));

    fireEvent.changeText(searchBox(), 'asha');

    expect(screen.getByRole('button', { name: 'Asha Rao' })).toBeTruthy();
  });

  it('stays shut and calls onBlockedPress while blocked', () => {
    renderField({ blocked: true, onBlockedPress });

    fireEvent.press(screen.getByRole('button', { name: LABEL }));

    expect(onBlockedPress).toHaveBeenCalledTimes(1);
    expect(searchBox().props.editable).toBe(false);
    expect(screen.queryByRole('button', { name: 'Asha Rao' })).toBeNull();
  });

  it('offers Not Applicable when asked', () => {
    renderField({ showNotApplicable: true });

    fireEvent(searchBox(), 'focus');

    expect(screen.getByRole('button', { name: 'Not Applicable' })).toBeTruthy();
  });
});
