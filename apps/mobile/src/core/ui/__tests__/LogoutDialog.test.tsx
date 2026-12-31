import '@/core/i18n';
import { Modal } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { LogoutDialog } from '../LogoutDialog';
import { AppIcon } from '../icons';

const TITLE = 'Logout of eZazi?';
const MESSAGE =
  'You will need to sign in again to continue. Patient records and saved drafts stay on this device.';
const onConfirm = jest.fn();
const onDismiss = jest.fn();

function renderDialog(visible = true) {
  return render(<LogoutDialog visible={visible} onConfirm={onConfirm} onDismiss={onDismiss} />);
}

describe('LogoutDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks with the Figma title and line, and Go Back and Logout', () => {
    renderDialog();

    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText(MESSAGE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Logout' })).toBeTruthy();
  });

  // Figma: the logout arrow on the lavender badge, the menu's own Logout icon.
  it('draws the logout arrow on the lavender badge', () => {
    renderDialog();

    const icon = screen.UNSAFE_getAllByType(AppIcon).find((node) => node.props.name === 'login');
    expect(icon).toBeTruthy();
    expect(icon!.props.color).toBe(colors.dialogInfoIcon);
  });

  it('logs out only on Logout', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Logout' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('goes back on Go Back without logging out', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Go Back' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('goes back on the ✕ without logging out', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('goes back on the device Back button', () => {
    renderDialog();

    screen.UNSAFE_getByType(Modal).props.onRequestClose();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('renders nothing while it is not visible', () => {
    renderDialog(false);

    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
