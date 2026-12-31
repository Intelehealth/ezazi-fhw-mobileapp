import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { LinearGradient, Rect } from 'react-native-svg';
import { colors } from '@/core/config/theme';
import { AddPatientBanner } from '../AddPatientBanner';

describe('AddPatientBanner', () => {
  it('draws the label', () => {
    render(<AddPatientBanner onPress={jest.fn()} />);

    expect(screen.getByText('Add patient')).toBeTruthy();
  });

  it('calls onPress once when the banner is tapped', () => {
    const onPress = jest.fn();
    render(<AddPatientBanner onPress={onPress} />);

    fireEvent.press(screen.getByTestId('add-patient-banner'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports disabled when it has no handler', () => {
    render(<AddPatientBanner />);

    expect(screen.getByTestId('add-patient-banner').props.accessibilityState.disabled).toBe(true);
  });

  it('draws the gradient from the CTA start and end colours', () => {
    render(<AddPatientBanner onPress={jest.fn()} />);

    expect(screen.getByTestId('add-patient-banner-gradient')).toBeTruthy();

    const stopColors = screen.UNSAFE_root
      .findAll((node) => typeof node.props?.stopColor === 'string')
      .map((node) => node.props.stopColor as string);

    expect(stopColors).toEqual([colors.ctaGradientStart, colors.ctaGradientEnd]);
  });

  it('draws the label in DM Sans Medium', () => {
    render(<AddPatientBanner onPress={jest.fn()} />);

    const style = StyleSheet.flatten(screen.getByText('Add patient').props.style) as {
      fontFamily?: string;
    };
    expect(style.fontFamily).toBe('DMSans_500Medium');
  });

  it('fills the Rect with its own gradient', () => {
    render(<AddPatientBanner onPress={jest.fn()} />);

    const gradientId = screen.UNSAFE_getByType(LinearGradient).props.id as string;
    expect(gradientId).toBeTruthy();
    expect(screen.UNSAFE_getByType(Rect).props.fill).toBe(`url(#${gradientId})`);
  });

  it('clips its content, so the square gradient takes the round corners', () => {
    render(<AddPatientBanner onPress={jest.fn()} />);

    const style = StyleSheet.flatten(screen.getByTestId('add-patient-banner').props.style) as {
      overflow?: string;
    };
    expect(style.overflow).toBe('hidden');
  });

  // With a "100%" width the gradient left out the banner's padding and stopped short of the arrow.
  it('fills the whole banner with the gradient, padding included', () => {
    render(<AddPatientBanner onPress={jest.fn()} />);

    const style = StyleSheet.flatten(
      screen.getByTestId('add-patient-banner-gradient').props.style,
    ) as ViewStyle;
    expect(style).toMatchObject({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 });
    expect(style.width).toBeUndefined();
    expect(style.height).toBeUndefined();
  });

  it('reports the button role', () => {
    render(<AddPatientBanner onPress={jest.fn()} />);

    expect(screen.getByTestId('add-patient-banner').props.accessibilityRole).toBe('button');
  });
});
