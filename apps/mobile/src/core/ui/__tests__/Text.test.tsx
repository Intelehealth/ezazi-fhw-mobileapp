import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import type { TextStyle } from 'react-native';
import { MAX_TEXT_SCALE, Text, useShrinkToFit } from '../Text';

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

  // Android falls back to Roboto if a weight is sent next to the Lato face.
  it('sends weight normal with the Lato face', () => {
    render(<Text style={{ fontWeight: '900' }}>A</Text>);

    expect(styleOf('A').fontWeight).toBe('normal');
  });
});

describe('Text scale cap', () => {
  it('sends the 1.3 cap and leaves size, line height and letter spacing as set', () => {
    render(<Text style={{ fontSize: 10, lineHeight: 20, letterSpacing: 1 }}>A</Text>);

    const text = screen.getByText('A');
    const style = styleOf('A');

    expect(text.props.maxFontSizeMultiplier).toBe(MAX_TEXT_SCALE);
    expect(text.props.allowFontScaling).not.toBe(false);
    expect(style.fontSize).toBe(10);
    expect(style.lineHeight).toBe(20);
    expect(style.letterSpacing).toBe(1);
  });

  it("sends the cap with a caller's own font family, and keeps the family", () => {
    render(
      <Text style={{ fontFamily: 'DMSans_500Medium', fontSize: 10, lineHeight: 20 }}>A</Text>,
    );

    const style = styleOf('A');

    expect(screen.getByText('A').props.maxFontSizeMultiplier).toBe(MAX_TEXT_SCALE);
    expect(style.fontSize).toBe(10);
    expect(style.lineHeight).toBe(20);
    expect(style.fontFamily).toBe('DMSans_500Medium');
  });

  it('sends the cap when no fontSize is set', () => {
    render(<Text>A</Text>);

    const text = screen.getByText('A');

    expect(text.props.maxFontSizeMultiplier).toBe(MAX_TEXT_SCALE);
    expect(text.props.allowFontScaling).not.toBe(false);
  });

  it('sends no cap and keeps the size fixed when the caller turns font scaling off', () => {
    render(
      <Text allowFontScaling={false} style={{ fontSize: 10 }}>
        A
      </Text>,
    );

    const text = screen.getByText('A');

    expect(text.props.allowFontScaling).toBe(false);
    expect(text.props.maxFontSizeMultiplier).toBeUndefined();
    expect(styleOf('A').fontSize).toBe(10);
  });

  // As on the capped inputs that take caller props: the caller's own value comes last and wins.
  it.each([
    ['without', { fontSize: 10 }],
    ['with', { fontFamily: 'DMSans_500Medium', fontSize: 10 }],
  ])("keeps a caller's own cap, %s its own font family", (_name, style) => {
    render(
      <Text maxFontSizeMultiplier={1} style={style}>
        A
      </Text>,
    );

    expect(screen.getByText('A').props.maxFontSizeMultiplier).toBe(1);
  });
});

function ShrinkProbe() {
  return <Text>{useShrinkToFit() ? 'shrink' : 'full size'}</Text>;
}

// React Native's shrink-to-fit draws text smaller even when it fits, so our labels use it only
// when the phone's font size is above normal.
describe('useShrinkToFit', () => {
  it('is off at the normal font size', () => {
    render(<ShrinkProbe />);

    expect(screen.getByText('full size')).toBeTruthy();
  });

  it('is on when the phone font size is above normal', () => {
    setFontScale(1.15);
    render(<ShrinkProbe />);

    expect(screen.getByText('shrink')).toBeTruthy();
  });
});
