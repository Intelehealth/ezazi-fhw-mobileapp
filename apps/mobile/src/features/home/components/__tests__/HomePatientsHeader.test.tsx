import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { colors, fontSizes } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { HomePatientsHeader } from '../HomePatientsHeader';

// The real window by default, so the tests that set no size see the jest window as before.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

const setWindow = (width: number, fontScale = 1) =>
  windowMock.mockReturnValue({ width, height: 640, scale: 2, fontScale });

function styleOfText(text: string): { color?: string; lineHeight?: number } {
  return StyleSheet.flatten(screen.getByText(text).props.style) as {
    color?: string;
    lineHeight?: number;
  };
}

function chevronProps(): { color?: string; size?: number } {
  const found = screen
    .UNSAFE_getAllByType(AppIcon)
    .filter((node) => node.props.name === 'chevronRightLine');
  if (found.length !== 1) throw new Error(`expected one chevron, found ${found.length}`);
  return found[0].props as { color?: string; size?: number };
}

function viewAllTouchable() {
  const found = screen
    .UNSAFE_getAllByType(TouchableOpacity)
    .filter((node) => node.props.testID === 'home-view-all');
  if (found.length !== 1) throw new Error('expected one "View all" TouchableOpacity');
  return found[0];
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
    // Jest's window is 750 wide (tablet, scale 1.25); the line height is the link's font size.
    const lineHeight = styleOfText('View all').lineHeight ?? 0;

    expect(lineHeight).toBe(Math.round(fontSizes.homeViewAll.tablet * 1.25));

    expect(hitSlop.top + hitSlop.bottom + lineHeight).toBeGreaterThanOrEqual(48);
  });

  it('greys the chevron out with the text when nothing passes onViewAll', () => {
    render(<HomePatientsHeader />);

    expect(chevronProps().color).toBe(colors.textDisabled);
  });

  it('centres the touch area on the link: as much reach above as below', () => {
    render(<HomePatientsHeader onViewAll={jest.fn()} />);

    const hitSlop = viewAllTouchable().props.hitSlop as { top: number; bottom: number };
    expect(hitSlop.top).toBe(hitSlop.bottom);
  });

  it('grows the chevron with the width on an 800 dp tablet', () => {
    setWindow(800);
    render(<HomePatientsHeader onViewAll={jest.fn()} />);

    expect(chevronProps().size).toBe(Math.round((15 * 800) / 600));
  });

  it('reports "PATIENTS (in care)" as a header', () => {
    render(<HomePatientsHeader />);

    expect(screen.getByRole('header', { name: 'PATIENTS (in care)' })).toBeTruthy();
  });

  it('gives "PATIENTS (in care)" room for the bottoms of its brackets', () => {
    render(<HomePatientsHeader />);

    const style = StyleSheet.flatten(
      screen.getByRole('header', { name: 'PATIENTS (in care)' }).props.style,
    ) as { fontSize: number; lineHeight: number };
    expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(1.2);
  });

  it('reports the button role on "View all"', () => {
    render(<HomePatientsHeader onViewAll={jest.fn()} />);

    expect(screen.getByTestId('home-view-all').props.accessibilityRole).toBe('button');
  });
});
