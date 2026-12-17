import '@/core/i18n';
import { View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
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
});
