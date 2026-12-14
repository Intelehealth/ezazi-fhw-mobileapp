import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { AppButton } from '../AppButton';

const labelColor = (label: string) => StyleSheet.flatten(screen.getByText(label).props.style).color;

describe('AppButton', () => {
  it('presses through its handler', () => {
    const onPress = jest.fn();
    render(<AppButton label="Next" onPress={onPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('colours the label by variant, and by tone when disabled', () => {
    render(
      <>
        <AppButton label="Primary" onPress={jest.fn()} />
        <AppButton label="Outline" onPress={jest.fn()} variant="outline" />
        <AppButton label="Secondary" onPress={jest.fn()} variant="secondary" />
        <AppButton label="Disabled" onPress={jest.fn()} disabled />
        <AppButton label="Brand" onPress={jest.fn()} disabled disabledTone="brand" />
      </>,
    );

    expect(labelColor('Primary')).toBe(colors.onPrimary);
    expect(labelColor('Outline')).toBe(colors.primary);
    expect(labelColor('Secondary')).toBe(colors.buttonSecondaryTextFigma);
    expect(labelColor('Disabled')).toBe(colors.disabledText);
    expect(labelColor('Brand')).toBe(colors.onPrimary);
  });

  // Device test 30 Nov 2026: Save → 'saving' (disabled, borderWidth 0) → enabled again reset the border
  // width to "no value", and Android then clipped the gradient and the label away (a blank bar).
  it('keeps a set border width when a filled button is enabled again', () => {
    const borderWidth = () => StyleSheet.flatten(screen.getByRole('button').props.style).borderWidth;
    for (const variant of ['primary', 'destructive'] as const) {
      const { rerender, unmount } = render(<AppButton label="Save" onPress={jest.fn()} variant={variant} gradient />);
      rerender(<AppButton label="Save" onPress={jest.fn()} variant={variant} gradient disabled disabledTone="brand" />);
      rerender(<AppButton label="Save" onPress={jest.fn()} variant={variant} gradient />);
      expect(borderWidth()).toBe(0);
      unmount();
    }
  });

  it('sizes the gradient from the measured button, so a rotation cannot leave a flat band', () => {
    render(<AppButton label="Save" onPress={jest.fn()} gradient testID="save" />);
    const button = screen.getByTestId('save');

    fireEvent(button, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 902, height: 64 } } });
    expect(screen.getByTestId('app-button-gradient').props).toMatchObject({ width: 902, height: 64 });

    fireEvent(button, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 720, height: 64 } } });
    expect(screen.getByTestId('app-button-gradient').props).toMatchObject({ width: 720, height: 64 });
  });

  it('draws the Figma Main CTA gradient only when asked, on an enabled primary button', () => {
    const { rerender } = render(<AppButton label="Next" onPress={jest.fn()} gradient />);
    expect(screen.getByTestId('app-button-gradient')).toBeTruthy();

    rerender(<AppButton label="Next" onPress={jest.fn()} gradient disabled />);
    expect(screen.queryByTestId('app-button-gradient')).toBeNull();

    rerender(<AppButton label="Back" onPress={jest.fn()} gradient variant="secondary" />);
    expect(screen.queryByTestId('app-button-gradient')).toBeNull();

    rerender(<AppButton label="Next" onPress={jest.fn()} />);
    expect(screen.queryByTestId('app-button-gradient')).toBeNull();
  });
});

