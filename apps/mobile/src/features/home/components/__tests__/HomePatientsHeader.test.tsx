import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { colors, fontSizes } from '@/core/config/theme';
import { HomePatientsHeader } from '../HomePatientsHeader';

function styleOfText(text: string): { color?: string; lineHeight?: number } {
  return StyleSheet.flatten(screen.getByText(text).props.style) as {
    color?: string;
    lineHeight?: number;
  };
}

describe('HomePatientsHeader', () => {
  it('shows "PATIENTS" and "(in care)"', () => {
    render(<HomePatientsHeader />);

    expect(screen.getByText('PATIENTS')).toBeTruthy();
    expect(screen.getByText('(in care)')).toBeTruthy();
  });

  it('calls onViewAll once when "View all" is pressed', () => {
    const onViewAll = jest.fn();
    render(<HomePatientsHeader onViewAll={onViewAll} />);

    fireEvent.press(screen.getByTestId('home-view-all'));

    expect(onViewAll).toHaveBeenCalledTimes(1);
    expect(styleOfText('View all').color).toBe(colors.primary);
  });

  it('greys out "View all" when nothing passes onViewAll', () => {
    render(<HomePatientsHeader />);

    expect(screen.getByTestId('home-view-all').props.accessibilityState.disabled).toBe(true);

    // The host View carries no `disabled`; read it off the TouchableOpacity itself.
    const touchable = screen
      .UNSAFE_getAllByType(TouchableOpacity)
      .find((node) => node.props.testID === 'home-view-all');
    expect(touchable?.props.disabled).toBe(true);
    expect(styleOfText('View all').color).toBe(colors.textDisabled);
  });

  it('gives "View all" a touch area at least 48 dp tall', () => {
    render(<HomePatientsHeader onViewAll={jest.fn()} />);

    const touchable = screen
      .UNSAFE_getAllByType(TouchableOpacity)
      .find((node) => node.props.testID === 'home-view-all');
    const hitSlop = touchable?.props.hitSlop as { top: number; bottom: number };
    // Jest's window is 750 wide (tablet, scale 1.25). Unscaled, as the component reads it:
    // core Text draws the rendered line height 1.3× bigger under jest's font scale of 2.
    const lineHeight = Math.round(fontSizes.homeViewAll.tablet * 1.25);

    expect(hitSlop.top + hitSlop.bottom + lineHeight).toBeGreaterThanOrEqual(48);
  });
});
