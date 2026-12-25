import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Modal, StyleSheet, Text } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { colors } from '@/core/config/theme';
import { ConfirmDialog } from '../ConfirmDialog';
import { AppIcon } from '../icons';

const setup = (overrides: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) => {
  const handlers = { onCancel: jest.fn(), onConfirm: jest.fn() };
  render(
    <ConfirmDialog
      visible
      tone="danger"
      title="Capture SOS observation?"
      message="This will open the SOS observation form."
      cancelLabel="Cancel"
      confirmLabel="Capture SOS"
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
};

/** The nearest element above `node` that has a background colour: the tone badge, for a badge icon. */
const backgroundAbove = (node: ReactTestInstance): string | undefined => {
  let current = node.parent;
  while (current) {
    const bg = StyleSheet.flatten(current.props.style)?.backgroundColor;
    if (bg !== undefined) return bg as string;
    current = current.parent;
  }
  return undefined;
};

describe('ConfirmDialog', () => {
  it('shows the title, message and both actions', () => {
    setup({ note: 'Continue only if an SOS assessment is needed.' });

    expect(screen.getByText('Capture SOS observation?')).toBeTruthy();
    expect(screen.getByText('This will open the SOS observation form.')).toBeTruthy();
    expect(screen.getByText('Continue only if an SOS assessment is needed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Capture SOS' })).toBeTruthy();
  });

  it('leaves the note out when none is given', () => {
    setup();

    expect(screen.queryByText('Continue only if an SOS assessment is needed.')).toBeNull();
  });

  it('confirms and cancels through their own handlers', () => {
    const { onCancel, onConfirm } = setup();

    fireEvent.press(screen.getByRole('button', { name: 'Capture SOS' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('closes with ✕ as Cancel unless a close handler is given', () => {
    const { onCancel } = setup();
    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    const onClose = jest.fn();
    setup({ onClose });
    fireEvent.press(screen.getAllByRole('button', { name: 'Close dialog' }).at(-1)!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing while hidden', () => {
    setup({ visible: false });

    expect(screen.queryByText('Capture SOS observation?')).toBeNull();
  });

  it('one button and no ✕ when no cancel is given (a gate that cannot be dismissed)', () => {
    const onConfirm = jest.fn();
    render(
      <ConfirmDialog
        visible
        tone="warning"
        title="Permission required"
        message="Tap Continue, then turn on Alarms & reminders."
        confirmLabel="Continue"
        onConfirm={onConfirm}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.queryByLabelText('Close dialog')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('names its parts after its testID, for QA locators', () => {
    setup({ testID: 'sos-dialog' });

    expect(screen.getByTestId('sos-dialog')).toBeTruthy();
    expect(screen.getByTestId('sos-dialog-close')).toBeTruthy();
    expect(screen.getByTestId('sos-dialog-cancel')).toBeTruthy();
    expect(screen.getByTestId('sos-dialog-confirm')).toBeTruthy();
  });

  it('success tone, content under the message, and the gradient primary button', () => {
    render(
      <ConfirmDialog visible tone="success" title="Successful" message="Your password has been updated." confirmLabel="Back to Login" onConfirm={jest.fn()} onClose={jest.fn()}>
        <Text>Summary</Text>
      </ConfirmDialog>,
    );

    expect(screen.getByText('Successful')).toBeTruthy();
    expect(screen.getByText('Summary')).toBeTruthy();
    expect(screen.getByTestId('app-button-gradient')).toBeTruthy();
    expect(screen.getByLabelText('Close dialog')).toBeTruthy();
  });

  it('a gate hides the ✕ but Back still closes, and buttons can carry fuller screen-reader names', () => {
    const onClose = jest.fn();
    render(
      <ConfirmDialog
        visible
        tone="warning"
        title="Permissions Required"
        message="Please grant them to continue."
        cancelLabel="Close Now"
        cancelAccessibilityLabel="Close app"
        confirmLabel="Retry"
        confirmAccessibilityLabel="Retry permission request"
        onCancel={onClose}
        onConfirm={jest.fn()}
        onClose={onClose}
        hideClose
      />,
    );

    expect(screen.queryByLabelText('Close dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Close app' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry permission request' })).toBeTruthy();
    screen.UNSAFE_getByType(Modal).props.onRequestClose();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('info tone draws the refresh icon on the lavender badge', () => {
    render(
      <ConfirmDialog visible tone="info" title="Transferring Patients" message="Please wait." />,
    );

    const icon = screen.UNSAFE_getAllByType(AppIcon).find((node) => node.props.name === 'refresh');
    expect(icon).toBeTruthy();
    expect(backgroundAbove(icon!)).toBe(colors.dialogInfoBg);
  });

  it('with no buttons and no close handler: no button at all, and Back has a handler', () => {
    render(
      <ConfirmDialog visible tone="info" title="Transferring Patients" message="Please wait." />,
    );

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    const onRequestClose = screen.UNSAFE_getByType(Modal).props.onRequestClose;
    expect(typeof onRequestClose).toBe('function');
  });

  it('draws no buttons when only one of confirmLabel and onConfirm is given', () => {
    const { rerender } = render(
      <ConfirmDialog
        visible
        tone="info"
        title="Transferring Patients"
        message="Please wait."
        confirmLabel="Continue"
      />,
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);

    rerender(
      <ConfirmDialog
        visible
        tone="info"
        title="Transferring Patients"
        message="Please wait."
        onConfirm={jest.fn()}
      />,
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('with only a close handler: no buttons row, but the ✕ shows and closes', () => {
    const onClose = jest.fn();
    render(
      <ConfirmDialog
        visible
        tone="info"
        title="Transferring Patients"
        message="Please wait."
        onClose={onClose}
      />,
    );

    expect(screen.queryAllByRole('button')).toHaveLength(1);
    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
