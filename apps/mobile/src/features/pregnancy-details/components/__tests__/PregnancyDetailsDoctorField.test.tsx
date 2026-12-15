import '@/core/i18n';
import type { ComponentProps, ReactElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import type { ProviderSummary } from '../../stores/useFacilityDoctors';
import { AltArrowDownIcon } from '../icons/AltArrowDownIcon';
import { MagnifierIcon } from '../icons/MagnifierIcon';
import { PregnancyDetailsDoctorField } from '../PregnancyDetailsDoctorField';
import { pregnancyDetailsColors } from '../pregnancyDetailsColors';

/** The Step 88 props this field fills in. */
interface TriggerProps {
  label: string;
  optional?: boolean;
  value: string;
  placeholder: string;
  leftIcon: ReactElement<{ color: string }>;
  iconGap?: number;
  rightSlot?: ReactElement<{ color: string }>;
  error?: string;
  onPress: () => void;
}

const mockTrigger = jest.fn((_props: TriggerProps) => null);

jest.mock('../PregnancyDetailsPickerTrigger', () => ({
  PregnancyDetailsPickerTrigger: (props: TriggerProps) => mockTrigger(props),
}));

function lastTrigger(): TriggerProps {
  const call = mockTrigger.mock.calls.at(-1);
  if (call === undefined) throw new Error('the trigger never rendered');
  return call[0];
}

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

const LIST_TITLE = 'Select Primary Doctor';
const onSelect = jest.fn();
const onBlockedPress = jest.fn();

function renderField(props: Partial<ComponentProps<typeof PregnancyDetailsDoctorField>> = {}) {
  return render(
    <PregnancyDetailsDoctorField
      label="Primary doctor"
      listTitle={LIST_TITLE}
      doctors={DOCTORS}
      selectedUuid=""
      selectedName=""
      onSelect={onSelect}
      {...props}
    />,
  );
}

describe('PregnancyDetailsDoctorField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('hands the trigger its label, the placeholder, the picked name and the error', () => {
    renderField({ optional: true, selectedName: 'Asha Rao', error: 'Pick a doctor' });

    expect(lastTrigger()).toMatchObject({
      label: 'Primary doctor',
      optional: true,
      value: 'Asha Rao',
      placeholder: 'Search and select doctor',
      error: 'Pick a doctor',
    });
  });

  it('draws a dark magnifier on the left and a grey chevron on the right', () => {
    renderField();

    const { leftIcon, rightSlot } = lastTrigger();
    expect(leftIcon.type).toBe(MagnifierIcon);
    expect(leftIcon.props.color).toBe(colors.primaryTextFigma);
    expect(rightSlot?.type).toBe(AltArrowDownIcon);
    expect(rightSlot?.props.color).toBe(pregnancyDetailsColors.doctorChevron);
  });

  it('asks the trigger for the search icon gap, Figma 12', () => {
    renderField();

    expect(lastTrigger().iconGap).toBe(9);
  });

  it('opens the list on a tap', () => {
    renderField();
    expect(screen.queryByText(LIST_TITLE)).toBeNull();

    act(() => lastTrigger().onPress());

    expect(screen.getByText(LIST_TITLE)).toBeTruthy();
  });

  it('hands up the pick and closes the list', () => {
    renderField();
    act(() => lastTrigger().onPress());

    fireEvent.press(screen.getByRole('button', { name: 'Vikram Shah' }));

    expect(onSelect).toHaveBeenCalledWith('user-2', 'Vikram Shah');
    expect(screen.queryByText(LIST_TITLE)).toBeNull();
  });

  it('stays shut and calls onBlockedPress while blocked', () => {
    renderField({ blocked: true, onBlockedPress });

    act(() => lastTrigger().onPress());

    expect(onBlockedPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(LIST_TITLE)).toBeNull();
  });

  it('offers Not Applicable when asked', () => {
    renderField({ showNotApplicable: true });

    act(() => lastTrigger().onPress());

    expect(screen.getByRole('button', { name: 'Not Applicable' })).toBeTruthy();
  });
});
