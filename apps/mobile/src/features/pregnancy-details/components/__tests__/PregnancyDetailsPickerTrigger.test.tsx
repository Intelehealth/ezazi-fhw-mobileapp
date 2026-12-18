import '@/core/i18n';
import { StyleSheet, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { PregnancyDetailsPickerTrigger } from '../PregnancyDetailsPickerTrigger';

const onPress = jest.fn();

function renderTrigger(value: string, error?: string) {
  return render(
    <PregnancyDetailsPickerTrigger
      label="Admission date"
      value={value}
      placeholder="Select admission date"
      leftIcon={<View testID="left-icon" />}
      error={error}
      onPress={onPress}
    />,
  );
}

describe('PregnancyDetailsPickerTrigger', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the placeholder while there is no value', () => {
    renderTrigger('');

    expect(screen.getByText('Select admission date')).toBeTruthy();
  });

  it('shows the value instead of the placeholder', () => {
    renderTrigger('05-01-26');

    expect(screen.getByText('05-01-26')).toBeTruthy();
    expect(screen.queryByText('Select admission date')).toBeNull();
  });

  it('draws the left icon', () => {
    renderTrigger('');

    expect(screen.getByTestId('left-icon')).toBeTruthy();
  });

  it('gives a screen reader the picked value, or the placeholder', () => {
    const { rerender } = renderTrigger('05-01-26');
    const box = () => screen.getByRole('button', { name: 'Admission date' });
    expect(box().props.accessibilityValue).toEqual({ text: '05-01-26' });

    rerender(
      <PregnancyDetailsPickerTrigger
        label="Admission date"
        value=""
        placeholder="Select admission date"
        leftIcon={<View testID="left-icon" />}
        onPress={onPress}
      />,
    );
    expect(box().props.accessibilityValue).toEqual({ text: 'Select admission date' });
  });

  it('calls onPress when the box is tapped', () => {
    renderTrigger('');

    fireEvent.press(screen.getByRole('button', { name: 'Admission date' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the error under the box', () => {
    renderTrigger('', 'Please select a valid admission date');

    expect(screen.getByText('Please select a valid admission date')).toBeTruthy();
  });

  it('outlines the box in the error colour when there is an error', () => {
    renderTrigger('', 'Please select a valid admission date');

    const box = screen.getByRole('button', { name: 'Admission date' });
    expect(StyleSheet.flatten(box.props.style)?.borderColor).toBe(colors.error);
  });

  it('keeps the field border when there is no error', () => {
    renderTrigger('');

    const box = screen.getByRole('button', { name: 'Admission date' });
    expect(StyleSheet.flatten(box.props.style)?.borderColor).toBe(colors.registrationFieldBorder);
  });
});
