import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, TextInput, useWindowDimensions } from 'react-native';
import { AppIcon } from '@/core/ui/icons';
import { HomeSearchButton } from '../HomeSearchButton';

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

const PLACEHOLDER = 'Search patient by name or patient ID';

describe('HomeSearchButton', () => {
  it('shows the placeholder', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    expect(screen.getByText(PLACEHOLDER)).toBeTruthy();
  });

  it('calls onPress once when it is tapped', () => {
    const onPress = jest.fn();
    render(<HomeSearchButton onPress={onPress} />);

    fireEvent.press(screen.getByTestId('home-search'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports disabled when it has no handler', () => {
    render(<HomeSearchButton />);

    expect(screen.getByTestId('home-search').props.accessibilityState.disabled).toBe(true);
  });

  it('holds no text input, so no keyboard can open', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    expect(screen.UNSAFE_queryAllByType(TextInput)).toHaveLength(0);
  });

  it('keeps the hint to one line and shrinks it to fit at a large font size', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    const hint = screen.getByText(PLACEHOLDER);
    expect(hint.props.numberOfLines).toBe(1);
    expect(hint.props.adjustsFontSizeToFit).toBe(true);
  });

  it('keeps the hint at full size at the normal font size', () => {
    setNormalFontSize();
    render(<HomeSearchButton onPress={jest.fn()} />);

    expect(screen.getByText(PLACEHOLDER).props.adjustsFontSizeToFit).toBe(false);
  });

  it('gives the hint room for the tails of p and y', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    const style = StyleSheet.flatten(screen.getByText(PLACEHOLDER).props.style) as {
      fontSize: number;
      lineHeight: number;
    };
    expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(1.2);
  });

  it('draws the magnifier icon', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    const icons = screen.UNSAFE_getAllByType(AppIcon).map((node) => node.props.name);
    expect(icons).toEqual(['magnifier']);
  });

  it('reports the button role', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    expect(screen.getByTestId('home-search').props.accessibilityRole).toBe('button');
  });
});
