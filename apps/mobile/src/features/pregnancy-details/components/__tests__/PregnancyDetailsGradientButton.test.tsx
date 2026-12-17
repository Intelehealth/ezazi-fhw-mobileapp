import '@/core/i18n';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { PregnancyDetailsGradientButton } from '../PregnancyDetailsGradientButton';

const onPress = jest.fn();

function heightOf(style: StyleProp<ViewStyle>): number | undefined {
  return StyleSheet.flatten(style)?.height as number | undefined;
}

describe('PregnancyDetailsGradientButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders its label and calls onPress when tapped', () => {
    render(<PregnancyDetailsGradientButton label="Continue" onPress={onPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports itself disabled and ignores a press while a save runs', () => {
    render(<PregnancyDetailsGradientButton label="Start Observation" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Start Observation' });
    fireEvent.press(button);

    expect(button.props.accessibilityState.disabled).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('stands exactly as tall as the Back button beside it', () => {
    render(
      <>
        <AppButton label="Back" variant="secondary" onPress={() => {}} />
        <PregnancyDetailsGradientButton label="Continue" onPress={onPress} />
      </>,
    );

    const back = heightOf(screen.getByRole('button', { name: 'Back' }).props.style);
    const next = heightOf(screen.UNSAFE_getByType(LinearGradient).props.style);

    expect(back).toBeGreaterThan(0);
    expect(next).toBe(back);
  });

  it('draws the primary gradient while enabled', () => {
    render(<PregnancyDetailsGradientButton label="Continue" onPress={onPress} />);

    expect(screen.UNSAFE_getByType(LinearGradient).props.colors).toEqual([
      colors.primary,
      colors.registrationGradientEnd,
    ]);
  });

  it('draws the flat grey fill while disabled', () => {
    render(<PregnancyDetailsGradientButton label="Continue" onPress={onPress} disabled />);

    expect(screen.UNSAFE_getByType(LinearGradient).props.colors).toEqual([
      colors.buttonDisabledFigma,
      colors.buttonDisabledFigma,
    ]);
  });
});
