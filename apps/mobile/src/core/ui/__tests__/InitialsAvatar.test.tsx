import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { TextStyle } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { InitialsAvatar } from '../InitialsAvatar';

// A 360 dp phone at font scale 1, so the assertions below read the `phone` tokens.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const setWindow = (width: number, height: number, fontScale = 1) =>
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale,
  });

beforeEach(() => {
  setWindow(360, 640);
});

const boxStyle = () => StyleSheet.flatten(screen.UNSAFE_getByType(View).props.style);

const letterSize = (letters: string): number | undefined =>
  (StyleSheet.flatten(screen.getByText(letters).props.style) as TextStyle).fontSize;

describe('InitialsAvatar', () => {
  it('shows the first and last initials of the name', () => {
    render(<InitialsAvatar name="Priya Jadhav" />);

    expect(screen.getByText('PJ')).toBeTruthy();
  });

  it('shows one letter when the name is one word', () => {
    render(<InitialsAvatar name="Priya" />);

    expect(screen.getByText('P')).toBeTruthy();
  });

  // No letters to take: the person glyph stands in, so the circle is never
  // drawn empty. Nothing to query by text, so the absence is what is checked.
  it('draws no letters when the name is blank', () => {
    render(<InitialsAvatar name="   " />);

    expect(screen.queryByText('')).toBeNull();
  });

  it('draws the person glyph at 0.4 of the box when the name is blank', () => {
    render(<InitialsAvatar name="   " />);

    const side = dimens.patientListAvatar.phone;
    const glyphs = screen.UNSAFE_getAllByType(AppIcon).filter((n) => n.props.name === 'person');

    expect(glyphs).toHaveLength(1);
    expect(glyphs[0].props.size).toBe(Math.round(side * 0.4));
  });

  // A 750 dp window takes the tablet branch and scales the tablet token by 750/600.
  it('draws the Search list circle on a tablet when no size or corner radius is given', () => {
    setWindow(750, 1334);
    render(<InitialsAvatar name="Priya Jadhav" />);

    const side = Math.round(dimens.patientListAvatar.tablet * (750 / 600));

    expect(boxStyle()).toMatchObject({ width: side, height: side, borderRadius: side / 2 });
  });

  it('draws a circle on a phone when no corner radius is given', () => {
    render(<InitialsAvatar name="Priya Jadhav" />);

    const side = dimens.patientListAvatar.phone;

    expect(boxStyle()).toMatchObject({ width: side, height: side, borderRadius: side / 2 });
  });

  it('draws a rounded square at the size and corners the caller gives', () => {
    render(<InitialsAvatar name="Priya Jadhav" size={50} cornerRadius={12} />);

    expect(boxStyle()).toMatchObject({ width: 50, height: 50, borderRadius: 12 });
  });

  it('draws the letters at the Search list size when no size is given', () => {
    render(<InitialsAvatar name="Priya Jadhav" />);

    expect(letterSize('PJ')).toBe(15);
  });

  it('draws smaller letters in a box too small for the list size', () => {
    render(<InitialsAvatar name="Priya Jadhav" size={32} />);

    expect(letterSize('PJ')).toBe(13);
  });

  // Shrink-to-fit runs only above the normal font size (useShrinkToFit in core/ui/Text).
  it('keeps the letters on one line and lets them shrink to fit at a large font size', () => {
    setWindow(360, 640, 2);
    render(<InitialsAvatar name="Mary Wills" />);

    const letters = screen.getByText('MW');

    expect(letters.props.numberOfLines).toBe(1);
    expect(letters.props.adjustsFontSizeToFit).toBe(true);
    expect(letters.props.minimumFontScale).toBe(0.6);
  });

  it('keeps the letters at full size at the normal font size', () => {
    render(<InitialsAvatar name="Mary Wills" />);

    expect(screen.getByText('MW').props.adjustsFontSizeToFit).toBe(false);
  });

  // A narrow tablet, where a 0.4 cap would cut the scaled letters by 1 dp.
  it('keeps the full tablet letter size on a 620 dp tablet', () => {
    setWindow(620, 1000);
    render(<InitialsAvatar name="Priya Jadhav" />);

    expect(letterSize('PJ')).toBe(Math.round((16 * 620) / 600));
    expect(letterSize('PJ')).toBe(17);
  });
});
