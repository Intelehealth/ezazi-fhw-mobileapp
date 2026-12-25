import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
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
});
