import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { Modal } from 'react-native';
import { MenuCard } from '../MenuCard';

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

  it('presses nothing while every row is disabled', () => {
    const { onResetApp, onLogout, onEndShift } = renderCard({ disabled: true });

    fireEvent.press(screen.getByTestId('menu-card-reset'));
    fireEvent.press(screen.getByTestId('menu-card-logout'));
    fireEvent.press(screen.getByTestId('menu-card-end-shift'));

    expect(onResetApp).not.toHaveBeenCalled();
    expect(onLogout).not.toHaveBeenCalled();
    expect(onEndShift).not.toHaveBeenCalled();
  });
});
