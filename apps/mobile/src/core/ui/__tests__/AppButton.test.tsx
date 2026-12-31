import { StyleSheet, useWindowDimensions } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { AppButton } from '../AppButton';

// The real window by default (jest's: 750 wide, font scale 2); a test may set the normal font size.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

/** Jest's own window (750 wide) at the phone's normal font size. */
const setNormalFontSize = () =>
  windowMock.mockReturnValue({ width: 750, height: 1334, scale: 2, fontScale: 1 });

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

  // A long label ("Confirm Handover" on a compact dialog button) wraps onto a second, centred line
  // at full size; it shrinks only when two lines do not fit the button's fixed height.
  it('lets the label wrap onto two centred lines and shrinks it only past that', () => {
    render(<AppButton label="Confirm Handover" onPress={jest.fn()} size="compact" />);

    const label = screen.getByText('Confirm Handover');
    expect(label.props.numberOfLines).toBe(2);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(StyleSheet.flatten(label.props.style)).toMatchObject({ textAlign: 'center', flexShrink: 1 });
    expect(StyleSheet.flatten(label.props.style).lineHeight).toBeUndefined();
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

  // React Native's shrink-to-fit draws text smaller even when it fits, so it is off at normal size.
  it('keeps the label at full size at the normal font size', () => {
    setNormalFontSize();
    render(<AppButton label="Confirm Handover" onPress={jest.fn()} size="compact" />);

    expect(screen.getByText('Confirm Handover').props.adjustsFontSizeToFit).toBe(false);
  });
});

