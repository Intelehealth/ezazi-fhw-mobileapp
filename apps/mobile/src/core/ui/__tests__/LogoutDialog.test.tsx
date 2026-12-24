import '@/core/i18n';
import { Modal } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { LogoutDialog } from '../LogoutDialog';

const QUESTION = 'Are you sure you want to Logout?';
const onConfirm = jest.fn();
const onDismiss = jest.fn();

function renderDialog(visible = true) {
  return render(<LogoutDialog visible={visible} onConfirm={onConfirm} onDismiss={onDismiss} />);
}

describe('LogoutDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks the legacy question with Cancel and Yes, and no title or X', () => {
    renderDialog();

    expect(screen.getByText(QUESTION)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Yes' })).toBeTruthy();
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('confirms only on Yes', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses on Cancel without confirming', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cancels on the back button, as the legacy dialog does', () => {
    renderDialog();

    fireEvent(screen.UNSAFE_getByType(Modal), 'requestClose');

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('renders nothing while it is not visible', () => {
    renderDialog(false);

    expect(screen.queryByText(QUESTION)).toBeNull();
  });
});
