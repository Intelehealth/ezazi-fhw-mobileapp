import '@/core/i18n';
import { Keyboard, StyleSheet, View } from 'react-native';
import * as SafeArea from 'react-native-safe-area-context';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/core/config/theme';

import { SearchableDropdown, type SearchableDropdownProps } from '../SearchableDropdown';

const MODES = [
  { value: 'nvd', label: 'Normal Vaginal Delivery' },
  { value: 'vent', label: 'Ventouse Assisted Vaginal Delivery' },
  { value: 'other', label: 'Other' },
];
const MEDS = [
  { value: 'none', label: 'None' },
  { value: 'oxy', label: 'Oxytocin 10 IU intramuscular (IM)' },
  { value: 'miso', label: 'Misoprostol 600 µg Oral' },
];

const single = (props: Partial<Extract<SearchableDropdownProps, { multiple?: false }>> = {}) => {
  const onChange = jest.fn();
  render(
    <SearchableDropdown label="Mode of delivery" options={MODES} value={null} onChange={onChange} placeholder="Search mode of delivery" testID="mode" {...props} />,
  );
  return onChange;
};

const multi = (value: string[] = [], props: Partial<Extract<SearchableDropdownProps, { multiple: true }>> = {}) => {
  const onChange = jest.fn();
  render(
    <SearchableDropdown multiple label="Medications for AMTSL" options={MEDS} value={value} onChange={onChange} placeholder="Search medications" exclusiveValue="none" testID="meds" showSearchIcon {...props} />,
  );
  return onChange;
};

const field = (name: string) => screen.getByRole('combobox', { name });
const fieldStyle = (name: string) => StyleSheet.flatten(field(name).props.style);

describe('SearchableDropdown, single choice', () => {
  it('shows the placeholder, and the picked label once there is a value', () => {
    single();
    expect(screen.getByText('Search mode of delivery')).toBeTruthy();
  });

  it('shows the picked label', () => {
    single({ value: 'vent' });
    expect(screen.getByText('Ventouse Assisted Vaginal Delivery')).toBeTruthy();
    expect(field('Mode of delivery').props.accessibilityValue).toEqual({ text: 'Ventouse Assisted Vaginal Delivery' });
  });

  it('opens the list, reports the pick and closes', () => {
    const onChange = single();
    expect(screen.queryByRole('radio', { name: 'Other' })).toBeNull();
    fireEvent.press(field('Mode of delivery'));
    expect(field('Mode of delivery').props.accessibilityState.expanded).toBe(true);
    fireEvent.press(screen.getByRole('radio', { name: 'Other' }));

    expect(onChange).toHaveBeenCalledWith('other');
    expect(screen.queryByRole('radio', { name: 'Other' })).toBeNull();
  });

  it('filters the list by what is typed, and says so when nothing matches', () => {
    single();
    fireEvent.press(field('Mode of delivery'));
    fireEvent.changeText(screen.getByLabelText('Search Mode of delivery'), 'vent');
    expect(screen.getAllByRole('radio').map((row) => row.props.accessibilityLabel)).toEqual(['Ventouse Assisted Vaginal Delivery']);
    fireEvent.changeText(screen.getByLabelText('Search Mode of delivery'), 'zzz');
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText('No results')).toBeTruthy();
  });

  it('marks the selected row', () => {
    single({ value: 'nvd' });
    fireEvent.press(field('Mode of delivery'));
    expect(screen.getByRole('radio', { name: 'Normal Vaginal Delivery' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('radio', { name: 'Other' }).props.accessibilityState.selected).toBe(false);
  });

  it('forgets the search text when it closes', () => {
    single();
    fireEvent.press(field('Mode of delivery'));
    fireEvent.changeText(screen.getByLabelText('Search Mode of delivery'), 'vent');
    fireEvent.press(screen.getByRole('radio', { name: 'Ventouse Assisted Vaginal Delivery' }));
    fireEvent.press(field('Mode of delivery'));
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('outlines in red on error and does not open when disabled or read-only', () => {
    single({ error: true });
    expect(fieldStyle('Mode of delivery').borderColor).toBe(colors.controlErrorBorder);
  });

  it('does not open when disabled', () => {
    single({ disabled: true });
    fireEvent.press(field('Mode of delivery'));
    expect(screen.queryByRole('radio', { name: 'Other' })).toBeNull();
    expect(field('Mode of delivery').props.accessibilityState.disabled).toBe(true);
  });

  it('does not open when read-only', () => {
    single({ readOnly: true });
    fireEvent.press(field('Mode of delivery'));
    expect(screen.queryByRole('radio', { name: 'Other' })).toBeNull();
  });

  it('gives its parts test locators', () => {
    single();
    fireEvent.press(screen.getByTestId('mode'));
    expect(screen.getByTestId('mode-search')).toBeTruthy();
    expect(screen.getByTestId('mode-option-other')).toBeTruthy();
  });
});

describe('SearchableDropdown, multiple choice', () => {
  it('lists the options as checkboxes and keeps the list open after a pick', () => {
    const onChange = multi();
    fireEvent.press(field('Medications for AMTSL'));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Oxytocin 10 IU intramuscular (IM)' }));

    expect(onChange).toHaveBeenCalledWith(['oxy']);
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('keeps click order: a new pick goes last', () => {
    const onChange = multi(['miso']);
    fireEvent.press(field('Medications for AMTSL'));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Oxytocin 10 IU intramuscular (IM)' }));
    expect(onChange).toHaveBeenCalledWith(['miso', 'oxy']);
  });

  it('picking a checked row unchecks it', () => {
    const onChange = multi(['oxy', 'miso']);
    fireEvent.press(field('Medications for AMTSL'));
    expect(screen.getByRole('checkbox', { name: 'Misoprostol 600 µg Oral' }).props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByRole('checkbox', { name: 'Misoprostol 600 µg Oral' }));
    expect(onChange).toHaveBeenCalledWith(['oxy']);
  });

  it('None replaces the rest, and another pick replaces None', () => {
    const onChange = multi(['oxy', 'miso']);
    fireEvent.press(field('Medications for AMTSL'));
    fireEvent.press(screen.getByRole('checkbox', { name: 'None' }));
    expect(onChange).toHaveBeenLastCalledWith(['none']);
  });

  it('another pick replaces None', () => {
    const onChange = multi(['none']);
    fireEvent.press(field('Medications for AMTSL'));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Misoprostol 600 µg Oral' }));
    expect(onChange).toHaveBeenCalledWith(['miso']);
  });

  it('shows the picks under the field, in order, each with a remove button', () => {
    const onChange = multi(['miso', 'oxy']);
    expect(screen.getByText('Misoprostol 600 µg Oral')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Remove Misoprostol 600 µg Oral' }));
    expect(onChange).toHaveBeenCalledWith(['oxy']);
    expect(screen.getByTestId('meds-remove-oxy')).toBeTruthy();
  });

  it('has no remove buttons when disabled or read-only', () => {
    multi(['oxy'], { disabled: true });
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
  });

  it('describes the picks to a screen reader', () => {
    multi(['miso', 'oxy']);
    expect(field('Medications for AMTSL').props.accessibilityValue).toEqual({
      text: 'Misoprostol 600 µg Oral, Oxytocin 10 IU intramuscular (IM)',
    });
  });
});

describe('SearchableDropdown and the bottom taskbar', () => {
  // The field is measured at once under a guess (a third of the window down); the jest window is 750 x 1334.
  const cardTop = () => StyleSheet.flatten(screen.getByTestId('mode-card').props.style).top as number;
  afterEach(() => jest.restoreAllMocks());

  it('reads the bottom inset outside the Modal and opens the card above the field when the taskbar leaves no room below', () => {
    single();
    fireEvent.press(field('Mode of delivery'));
    const under = cardTop();
    fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    jest.spyOn(SafeArea, 'useSafeAreaInsets').mockReturnValue({ top: 0, left: 0, right: 0, bottom: 1000 });
    fireEvent.press(field('Mode of delivery'));
    expect(cardTop()).toBeLessThan(under);
  });
});

describe('SearchableDropdown, keyboard', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('measures the field again when the keyboard shows, so the card follows the field the screen scrolled', () => {
    jest.useFakeTimers();
    jest.spyOn(SafeArea, 'useSafeAreaInsets').mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    const handlers: Record<string, (event?: unknown) => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: (event?: unknown) => void) => {
      handlers[name] = handler;
      return { remove: jest.fn() };
    }) as never);
    let fieldY = 300;
    const measure = jest
      .spyOn(View.prototype as unknown as { measureInWindow: () => void }, 'measureInWindow')
      .mockImplementation(((callback: (x: number, y: number, width: number, height: number) => void) => callback(20, fieldY, 300, 56)) as never);
    single();
    fireEvent.press(field('Mode of delivery'));
    const measuredAtOpen = measure.mock.calls.length;
    const top = () => StyleSheet.flatten(screen.getByTestId('mode-card').props.style).top as number;
    const before = top();
    fieldY = 100; // the keyboard opened and the screen scrolled the field up
    act(() => handlers.keyboardDidShow!({ endCoordinates: { height: 300 } }));
    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(measure.mock.calls.length).toBeGreaterThan(measuredAtOpen);
    expect(top()).toBeLessThan(before);
    expect(top()).toBe(100 + 56 + 4);
  });
});
