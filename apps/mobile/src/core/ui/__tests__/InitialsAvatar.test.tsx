import { StyleSheet, View } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { dimens } from '@/core/config/theme';
import { InitialsAvatar } from '../InitialsAvatar';

const boxStyle = () => StyleSheet.flatten(screen.UNSAFE_getByType(View).props.style);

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

  // The jest window is 750dp wide, so useResponsive takes the tablet branch and
  // scales the tablet token by 750/600.
  it('draws the Search list circle when no size or corner radius is given', () => {
    render(<InitialsAvatar name="Priya Jadhav" />);

    const side = Math.round(dimens.patientListAvatar.tablet * (750 / 600));

    expect(boxStyle()).toMatchObject({ width: side, height: side, borderRadius: side / 2 });
  });

  it('draws a rounded square at the size and corners the caller gives', () => {
    render(<InitialsAvatar name="Priya Jadhav" size={50} cornerRadius={12} />);

    expect(boxStyle()).toMatchObject({ width: 50, height: 50, borderRadius: 12 });
  });
});
