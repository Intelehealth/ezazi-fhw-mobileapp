import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { dimens } from '@/core/config/theme';
import { PregnancyDetailsAddButton } from '../PregnancyDetailsAddButton';

const onPress = jest.fn();
const NAME = 'Add other risk factor';

describe('PregnancyDetailsAddButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reads "+ Add" and is named for screen readers', () => {
    render(<PregnancyDetailsAddButton onPress={onPress} />);

    expect(screen.getByText('+ Add')).toBeTruthy();
    expect(screen.getByRole('button', { name: NAME })).toBeTruthy();
  });

  it('calls onPress when tapped', () => {
    render(<PregnancyDetailsAddButton onPress={onPress} />);

    fireEvent.press(screen.getByRole('button', { name: NAME }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // It sits beside the other-risk box, which is a flat inputHeight.
  it('stands as tall as a text box', () => {
    render(<PregnancyDetailsAddButton onPress={onPress} />);

    const style = StyleSheet.flatten(screen.getByRole('button', { name: NAME }).props.style);
    expect(style.height).toBe(dimens.inputHeight);
  });
});
