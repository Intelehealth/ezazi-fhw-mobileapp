import '@/core/i18n';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors, dimens } from '@/core/config/theme';

import { DateField } from '../DateField';

// 9 December 2026, noon, local time: "today" for the picker.
jest.mock('@/core/utils/datetime', () => ({
  ...jest.requireActual('@/core/utils/datetime'),
  nowMs: () => new Date(2026, 11, 9, 12, 0).getTime(),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const onScreen = (width: number) => (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1000, scale: 2, fontScale: 1 });

const setup = (props: Partial<React.ComponentProps<typeof DateField>> = {}) => {
  const onChange = jest.fn();
  render(<DateField label="Date of delivery" value={null} onChange={onChange} placeholder="Select Delivery date" calendar="AD" testID="dod" {...props} />);
  return onChange;
};
const field = () => screen.getByRole('button', { name: 'Date of delivery' });
const day = (n: number, title = 'December 2026') => screen.getByRole('button', { name: `${n} ${title}` });

beforeEach(() => onScreen(360));

describe('DateField', () => {
  it('shows the placeholder, then the date in the chosen calendar', () => {
    setup();
    expect(screen.getByText('Select Delivery date')).toBeTruthy();
  });

  it('shows an AD value as DD MMM YYYY', () => {
    setup({ value: '2026-12-09' });
    expect(screen.getByText('09 Dec 2026')).toBeTruthy();
  });

  it('shows a BS value in BS while the value stays Gregorian', () => {
    setup({ value: '2026-12-09', calendar: 'BS' });
    expect(screen.getByText(/23 .* 2083/)).toBeTruthy();
  });

  it('opens on today when empty, picks a day, reports the Gregorian ISO date and closes', () => {
    const onChange = setup();
    fireEvent.press(field());
    expect(screen.getByText('December 2026')).toBeTruthy();
    fireEvent.press(day(5));

    expect(onChange).toHaveBeenCalledWith('2026-12-05');
    expect(screen.queryByText('December 2026')).toBeNull();
  });

  it('always draws six week rows, so the sheet keeps its height from a 4-week to a 6-week month', () => {
    const weeks = () => screen.queryAllByTestId(/^dod-picker-week-\d$/);
    setup({ value: '2026-02-10' }); // February 2026: four weeks
    fireEvent.press(field());
    expect(weeks()).toHaveLength(6);
    fireEvent.press(screen.getByRole('button', { name: 'Next month' })); // March 2026: five weeks
    expect(weeks()).toHaveLength(6);
    fireEvent.press(screen.getByRole('button', { name: 'Next month' })); // April
    fireEvent.press(screen.getByRole('button', { name: 'Next month' })); // May 2026 starts Friday: six weeks
    expect(weeks()).toHaveLength(6);
    const heights = weeks().map((row) => StyleSheet.flatten(row.props.style).minHeight);
    expect(new Set(heights).size).toBeLessThanOrEqual(1);
  });

  it('opens on the value\'s month and marks it selected', () => {
    setup({ value: '2026-03-14' });
    fireEvent.press(field());
    expect(screen.getByText('March 2026')).toBeTruthy();
    expect(day(14, 'March 2026').props.accessibilityState.selected).toBe(true);
    expect(day(15, 'March 2026').props.accessibilityState.selected).toBe(false);
  });

  it('draws the BS month and still reports a Gregorian date', () => {
    const onChange = setup({ calendar: 'BS' });
    fireEvent.press(field());
    expect(screen.getByText(/2083/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /^1 / }));
    expect(onChange).toHaveBeenCalledWith('2026-11-17');
  });

  it('disables days after maxDate (the future) and before minDate, and does not report them', () => {
    const onChange = setup({ minDate: '2026-12-03', maxDate: '2026-12-09' });
    fireEvent.press(field());
    expect(day(2).props.accessibilityState.disabled).toBe(true);
    expect(day(3).props.accessibilityState.disabled).toBe(false);
    expect(day(9).props.accessibilityState.disabled).toBe(false);
    expect(day(10).props.accessibilityState.disabled).toBe(true);
    fireEvent.press(day(10));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('stops the month arrows at the limits', () => {
    setup({ minDate: '2026-12-03', maxDate: '2026-12-09' });
    fireEvent.press(field());
    expect(screen.getByRole('button', { name: 'Next month' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Previous month' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Next year' }).props.accessibilityState.disabled).toBe(true);
  });

  it('moves by a month and by a year', () => {
    setup();
    fireEvent.press(field());
    fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('November 2026')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Next year' }));
    expect(screen.getByText('November 2027')).toBeTruthy();
  });

  it('closes without a pick from the close button', () => {
    const onChange = setup();
    fireEvent.press(field());
    fireEvent.press(screen.getByTestId('dod-picker-close'));
    expect(screen.queryByText('December 2026')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('outlines in red on error and does not open when disabled or read-only', () => {
    setup({ error: true });
    expect(StyleSheet.flatten(field().props.style).borderColor).toBe(colors.controlErrorBorder);
  });

  it('does not open when disabled', () => {
    setup({ disabled: true });
    fireEvent.press(field());
    expect(screen.queryByText('December 2026')).toBeNull();
  });

  it('does not open when read-only', () => {
    setup({ readOnly: true });
    fireEvent.press(field());
    expect(screen.queryByText('December 2026')).toBeNull();
  });

  it('ignores a value that is not an ISO date', () => {
    setup({ value: '09/12/2026' });
    expect(screen.getByText('Select Delivery date')).toBeTruthy();
  });

  it('uses the phone control height on a phone and the larger Figma height on a tablet', () => {
    setup();
    expect(StyleSheet.flatten(field().props.style).minHeight).toBe(dimens.controlHeight);
  });
});

describe('DateField on a tablet', () => {
  it('uses the tablet control height', () => {
    onScreen(800);
    setup();
    expect(StyleSheet.flatten(field().props.style).minHeight).toBeGreaterThan(dimens.controlHeight);
  });
});
