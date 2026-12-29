import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/core/config/theme';
import { ProgressBar } from '../ProgressBar';

const fillWidth = () => StyleSheet.flatten(screen.getByTestId('bar-fill').props.style).width;

describe('ProgressBar', () => {
  it('fills the share it is given, in the brand purple', () => {
    render(<ProgressBar progress={0.5} testID="bar" />);

    expect(fillWidth()).toBe('50%');
    expect(StyleSheet.flatten(screen.getByTestId('bar-fill').props.style).backgroundColor).toBe(
      colors.primary,
    );
    expect(screen.getByTestId('bar').props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 50,
    });
  });

  it.each([
    [-0.5, '0%'],
    [1.5, '100%'],
  ])('clamps %p to %s', (progress, width) => {
    render(<ProgressBar progress={progress} testID="bar" />);

    expect(fillWidth()).toBe(width);
  });
});
