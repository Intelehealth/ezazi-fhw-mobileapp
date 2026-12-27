import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { MenuCard } from '../MenuCard';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const setWidth = (width: number) =>
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width,
    height: 640,
    scale: 2,
    fontScale: 1,
  });

// A 360 dp phone, so the assertions below read the `phone` tokens.
beforeEach(() => {
  setWidth(360);
});

const styleOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<string, unknown>;

function renderCard(overrides: Partial<React.ComponentProps<typeof MenuCard>> = {}) {
  const props = {
    visible: true,
    top: 80,
    onClose: jest.fn(),
    onResetApp: jest.fn(),
    onLogout: jest.fn(),
    onEndShift: jest.fn(),
    ...overrides,
  };
  render(<MenuCard {...props} />);
  return props;
}

describe('MenuCard', () => {
  it('draws nothing while it is closed', () => {
    renderCard({ visible: false });

    expect(screen.queryByTestId('menu-card')).toBeNull();
    expect(screen.queryByText('Reset app')).toBeNull();
  });

  it('draws the three rows in order when it is open', () => {
    renderCard();

    expect(screen.getByTestId('menu-card')).toBeTruthy();
    expect(screen.getAllByText(/^(Reset app|Logout|End Shift)$/).map((n) => n.props.children)).toEqual([
      'Reset app',
      'Logout',
      'End Shift',
    ]);
  });

  it('calls only the tapped row’s handler', () => {
    const { onResetApp, onLogout, onEndShift, onClose } = renderCard();

    fireEvent.press(screen.getByTestId('menu-card-reset'));
    expect(onResetApp).toHaveBeenCalledTimes(1);
    expect(onLogout).not.toHaveBeenCalled();
    expect(onEndShift).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('menu-card-logout'));
    expect(onLogout).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByTestId('menu-card-end-shift'));
    expect(onEndShift).toHaveBeenCalledTimes(1);
  });

  it('closes on a tap outside the card', () => {
    const { onClose } = renderCard();

    fireEvent.press(screen.getByTestId('menu-card-scrim'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on the device Back button', () => {
    const { onClose } = renderCard();

    fireEvent(screen.UNSAFE_getByType(Modal), 'requestClose');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens under the app bar, lined up with the menu button', () => {
    renderCard({ top: 100 });

    const card = styleOf('menu-card');

    expect(card.top).toBe(100 + dimens.menuCardGap.phone);
    expect(card.right).toBe(dimens.appBarHPad);
    expect(card.width).toBe(320);
  });

  it('narrows the card to keep both gutters on a narrow phone', () => {
    setWidth(340);
    renderCard();

    expect(styleOf('menu-card').width).toBe(300);
  });

  it('draws the End Shift row in the danger colours', () => {
    renderCard();

    const power = screen.UNSAFE_getAllByType(AppIcon).filter((node) => node.props.name === 'power');
    const title = StyleSheet.flatten(screen.getByText('End Shift').props.style) as { color?: unknown };

    expect(styleOf('menu-card-end-shift').backgroundColor).toBe(colors.menuDangerRowBg);
    expect(title.color).toBe(colors.menuDangerAccent);
    expect(power).toHaveLength(1);
    expect(power[0].props.color).toBe(colors.menuDangerAccent);
  });

  it('presses nothing while every row is disabled', () => {
    const { onResetApp, onLogout, onEndShift } = renderCard({ disabled: true });

    fireEvent.press(screen.getByTestId('menu-card-reset'));
    fireEvent.press(screen.getByTestId('menu-card-logout'));
    fireEvent.press(screen.getByTestId('menu-card-end-shift'));

    expect(onResetApp).not.toHaveBeenCalled();
    expect(onLogout).not.toHaveBeenCalled();
    expect(onEndShift).not.toHaveBeenCalled();
  });

  // Without transparent, Android dims the whole screen behind the menu.
  it('opens on a see-through window', () => {
    renderCard();

    expect(screen.UNSAFE_getByType(Modal).props.transparent).toBe(true);
  });

  it('names the tap-outside area Close for a screen reader', () => {
    renderCard();

    expect(screen.getByTestId('menu-card-scrim').props.accessibilityLabel).toBe('Close');
  });

  it('is 560 wide on an 800 dp tablet', () => {
    setWidth(800);
    renderCard();

    expect(styleOf('menu-card').width).toBe(560);
  });
});
