import '@/core/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ContinueBar } from '../ContinueBar';

describe('ContinueBar', () => {
  it('draws Continue as the gradient button', () => {
    render(<ContinueBar onPress={jest.fn()} />);

    const bar = within(screen.getByTestId('shift-continue-bar'));
    expect(bar.getByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(bar.getByTestId('app-button-gradient')).toBeTruthy();
  });

  it('calls onPress once when Continue is pressed', () => {
    const onPress = jest.fn();
    render(<ContinueBar onPress={onPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
