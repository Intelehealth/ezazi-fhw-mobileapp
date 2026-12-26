import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import type { TextStyle } from 'react-native';
import { MAX_TEXT_SCALE, Text } from '../Text';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const setFontScale = (fontScale: number) =>
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width: 360,
    height: 640,
    scale: 2,
    fontScale,
  });

beforeEach(() => {
  setFontScale(1);
});

const faceOf = (label: string): string | undefined =>
  StyleSheet.flatten(screen.getByText(label).props.style)?.fontFamily;

const styleOf = (label: string): TextStyle =>
  StyleSheet.flatten(screen.getByText(label).props.style) as TextStyle;

describe('Text', () => {
  it('renders weight 900 as Lato Black', () => {
    render(<Text style={{ fontWeight: '900' }}>A</Text>);

    expect(faceOf('A')).toBe('Lato_900Black');
  });

  it('renders weight 700 as Lato Bold', () => {
    render(<Text style={{ fontWeight: '700' }}>A</Text>);

    expect(faceOf('A')).toBe('Lato_700Bold');
  });

  it('renders weight 500 as Lato Bold', () => {
    render(<Text style={{ fontWeight: '500' }}>A</Text>);

    expect(faceOf('A')).toBe('Lato_700Bold');
  });

  it('renders no weight as Lato Regular', () => {
    render(<Text>A</Text>);

    expect(faceOf('A')).toBe('Lato_400Regular');
  });

  it("keeps a caller's own fontFamily", () => {
    render(<Text style={{ fontFamily: 'DMSans_500Medium' }}>A</Text>);

    expect(faceOf('A')).toBe('DMSans_500Medium');
  });
});

describe('Text scale cap', () => {
  it('caps size, line height and letter spacing at 1.3 when the phone asks for 2', () => {
    setFontScale(2);
    render(<Text style={{ fontSize: 10, lineHeight: 20, letterSpacing: 1 }}>A</Text>);

    const style = styleOf('A');

    expect(style.fontSize).toBeCloseTo(13);
    expect(style.lineHeight).toBeCloseTo(26);
    expect(style.letterSpacing).toBeCloseTo(1.3);
    expect(screen.getByText('A').props.allowFontScaling).toBe(false);
  });

  it("scales a caller's own font family the same way, and keeps the family", () => {
    setFontScale(2);
    render(
      <Text style={{ fontFamily: 'DMSans_500Medium', fontSize: 10, lineHeight: 20 }}>A</Text>,
    );

    const style = styleOf('A');

    expect(style.fontSize).toBeCloseTo(13);
    expect(style.lineHeight).toBeCloseTo(26);
    expect(style.fontFamily).toBe('DMSans_500Medium');
    expect(screen.getByText('A').props.allowFontScaling).toBe(false);
  });

  it('follows a font scale under the cap', () => {
    setFontScale(1.1);
    render(<Text style={{ fontSize: 10 }}>A</Text>);

    expect(styleOf('A').fontSize).toBeCloseTo(11);
  });

  it('honours a font scale below 1', () => {
    setFontScale(0.85);
    render(<Text style={{ fontSize: 10 }}>A</Text>);

    expect(styleOf('A').fontSize).toBeCloseTo(8.5);
  });

  it('leaves the scaling to the platform, capped, when no fontSize is set', () => {
    setFontScale(2);
    render(<Text>A</Text>);

    const text = screen.getByText('A');

    expect(text.props.maxFontSizeMultiplier).toBe(MAX_TEXT_SCALE);
    expect(text.props.allowFontScaling).not.toBe(false);
  });

  it('keeps the size fixed when the caller turns font scaling off', () => {
    setFontScale(2);
    render(
      <Text allowFontScaling={false} style={{ fontSize: 10 }}>
        A
      </Text>,
    );

    expect(styleOf('A').fontSize).toBe(10);
  });
});
