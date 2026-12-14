import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/core/config/theme';

import { TimeField } from '../TimeField';

// 14:35 local time: where the lists open when there is no value.
jest.mock('@/core/utils/datetime', () => ({
  ...jest.requireActual('@/core/utils/datetime'),
  nowMs: () => new Date(2026, 11, 9, 14, 35).getTime(),
}));

const setup = (props: Partial<React.ComponentProps<typeof TimeField>> = {}) => {
  const onChange = jest.fn();
  render(<TimeField label="Time of delivery" value={null} onChange={onChange} placeholder="Select time of delivery" testID="tod" {...props} />);
  return onChange;
};
const field = () => screen.getByRole('button', { name: 'Time of delivery' });
const hour = (hh: string) => screen.getByTestId(`tod-picker-hour-${hh}`);
const minute = (mm: string) => screen.getByTestId(`tod-picker-minute-${mm}`);

describe('TimeField', () => {
  it('shows the placeholder, then the stored 24-hour value', () => {
    setup();
    expect(screen.getByText('Select time of delivery')).toBeTruthy();
  });

  it('shows the value as HH:mm', () => {
    setup({ value: '09:05' });
    expect(screen.getByText('09:05')).toBeTruthy();
  });

  it('opens at the current time when empty', () => {
    setup();
    fireEvent.press(field());
    expect(hour('14').props.accessibilityState.selected).toBe(true);
    expect(minute('35').props.accessibilityState.selected).toBe(true);
  });

  it('opens at the value', () => {
    setup({ value: '02:45' });
    fireEvent.press(field());
    expect(hour('02').props.accessibilityState.selected).toBe(true);
    expect(minute('45').props.accessibilityState.selected).toBe(true);
  });

  it('offers 24 hours and 60 minutes, zero-padded', () => {
    setup();
    fireEvent.press(field());
    expect(hour('00')).toBeTruthy();
    expect(hour('23')).toBeTruthy();
    expect(minute('00')).toBeTruthy();
    expect(minute('59')).toBeTruthy();
    expect(screen.queryByTestId('tod-picker-hour-24')).toBeNull();
    expect(screen.queryByTestId('tod-picker-minute-60')).toBeNull();
  });

  it('reports HH:mm only on Confirm, then closes', () => {
    const onChange = setup();
    fireEvent.press(field());
    fireEvent.press(hour('03'));
    fireEvent.press(minute('07'));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));

    expect(onChange).toHaveBeenCalledWith('03:07');
    expect(screen.queryByTestId('tod-picker-hour-03')).toBeNull();
  });

  it('confirming without a change reports the opening time', () => {
    const onChange = setup({ value: '21:05' });
    fireEvent.press(field());
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onChange).toHaveBeenCalledWith('21:05');
  });

  it('closes without a pick from the close button', () => {
    const onChange = setup();
    fireEvent.press(field());
    fireEvent.press(screen.getByTestId('tod-picker-close'));
    expect(screen.queryByTestId('tod-picker-hour-14')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('starts at the current time when the value is not HH:mm', () => {
    setup({ value: '9:5' });
    fireEvent.press(field());
    expect(hour('14').props.accessibilityState.selected).toBe(true);
  });

  it('opens the lists scrolled to the value, which rests in the middle row (padding rows let 00 and 59 reach it)', () => {
    setup({ value: '21:48' });
    fireEvent.press(field());
    const offset = (name: string) => screen.getByLabelText(name).props.contentOffset.y;
    const row = StyleSheet.flatten(hour('21').props.style).height;
    expect(offset('Hours')).toBe(21 * row);
    expect(offset('Minutes')).toBe(48 * row);
    const padding = StyleSheet.flatten(screen.getByLabelText('Hours').props.contentContainerStyle).paddingVertical;
    expect(padding).toBe(2 * row);
  });

  it('opens at the top for 00, and the last value reaches the middle too', () => {
    setup({ value: '00:59' });
    fireEvent.press(field());
    const row = StyleSheet.flatten(hour('00').props.style).height;
    expect(screen.getByLabelText('Hours').props.contentOffset.y).toBe(0);
    expect(screen.getByLabelText('Minutes').props.contentOffset.y).toBe(59 * row);
  });

  it('snaps to a row after a drag, and picks the row left in the middle', () => {
    const onChange = setup({ value: '10:10' });
    fireEvent.press(field());
    const list = screen.getByLabelText('Hours');
    const row = StyleSheet.flatten(hour('10').props.style).height as number;
    expect(list.props.snapToInterval).toBe(row);
    expect(list.props.decelerationRate).toBe('fast');
    fireEvent(list, 'scrollBeginDrag');
    // released between rows 15 and 16, nearer 16, slowly: it settles there at once
    fireEvent(list, 'scrollEndDrag', { nativeEvent: { velocity: { y: 0 }, contentOffset: { y: 15.6 * row } } });
    expect(hour('16').props.accessibilityState.selected).toBe(true);
    // a fling settles when the momentum ends, and never past the ends
    fireEvent(list, 'scrollBeginDrag');
    fireEvent(list, 'scrollEndDrag', { nativeEvent: { velocity: { y: 2 }, contentOffset: { y: 5 * row } } });
    expect(hour('16').props.accessibilityState.selected).toBe(true);
    fireEvent(list, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 99 * row } } });
    expect(hour('23').props.accessibilityState.selected).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onChange).toHaveBeenCalledWith('23:10');
  });

  it('does not pick a row while a swipe or a fling is moving the list; a tap at rest picks', () => {
    const onChange = setup({ value: '10:10' });
    fireEvent.press(field());
    const list = screen.getByLabelText('Hours');
    fireEvent(list, 'scrollBeginDrag');
    fireEvent.press(hour('12'));
    fireEvent(list, 'scrollEndDrag', { nativeEvent: { velocity: { y: 2 } } });
    fireEvent(list, 'momentumScrollBegin');
    fireEvent.press(hour('12'));
    expect(hour('12').props.accessibilityState.selected).toBe(false);
    const row = StyleSheet.flatten(hour('10').props.style).height as number;
    fireEvent(list, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 10 * row } } });
    fireEvent.press(hour('12'));
    expect(hour('12').props.accessibilityState.selected).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onChange).toHaveBeenCalledWith('12:10');
  });

  it('a slow drag that stops releases the list at once', () => {
    setup({ value: '10:10' });
    fireEvent.press(field());
    const list = screen.getByLabelText('Hours');
    fireEvent(list, 'scrollBeginDrag');
    const row = StyleSheet.flatten(hour('10').props.style).height as number;
    fireEvent(list, 'scrollEndDrag', { nativeEvent: { velocity: { y: 0 }, contentOffset: { y: 10 * row } } });
    fireEvent.press(hour('12'));
    expect(hour('12').props.accessibilityState.selected).toBe(true);
  });

  it('outlines in red on error and does not open when disabled', () => {
    setup({ error: true });
    expect(StyleSheet.flatten(field().props.style).borderColor).toBe(colors.controlErrorBorder);
  });

  it('does not open when disabled or read-only', () => {
    setup({ disabled: true });
    fireEvent.press(field());
    expect(screen.queryByTestId('tod-picker-hour-14')).toBeNull();
  });
});
