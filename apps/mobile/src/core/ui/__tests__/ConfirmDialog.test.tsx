import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Modal, StyleSheet, Text, TouchableOpacity, useWindowDimensions } from 'react-native';
import type { Insets } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { colors, dimens } from '@/core/config/theme';
import { ConfirmDialog } from '../ConfirmDialog';
import { AppIcon, CheckCircleIcon, DangerTriangleIcon } from '../icons';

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

const setWidth = (width: number) =>
  windowMock.mockReturnValue({ width, height: 640, scale: 2, fontScale: 1 });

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

/** The style of the nearest element above `node` that has a background colour: the tone badge, for a badge icon. */
const boxAbove = (node: ReactTestInstance) => {
  let current = node.parent;
  while (current) {
    const style = StyleSheet.flatten(current.props.style);
    if (style?.backgroundColor !== undefined) return style;
    current = current.parent;
  }
  return undefined;
};

const backgroundAbove = (node: ReactTestInstance) => boxAbove(node)?.backgroundColor as string | undefined;

/** The ✕'s touch area: its icon size, its hitSlop on each side, and the card padding it must stay inside. */
const closeTouchArea = () => {
  const close = screen
    .UNSAFE_getAllByType(TouchableOpacity)
    .find((node) => node.props.accessibilityLabel === 'Close dialog')!;
  const slop = close.props.hitSlop as number | Insets;
  const side = (key: keyof Insets) => (typeof slop === 'number' ? slop : (slop[key] ?? 0));
  const icon = screen.UNSAFE_getAllByType(AppIcon).find((node) => node.props.name === 'close')!;
  const padding = StyleSheet.flatten(screen.getByTestId('dlg').props.style).padding as number;
  return {
    size: icon.props.size as number,
    top: side('top'),
    bottom: side('bottom'),
    left: side('left'),
    right: side('right'),
    padding,
  };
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
    // No note box either: its info icon is not drawn.
    expect(screen.UNSAFE_queryAllByType(AppIcon).find((node) => node.props.name === 'infoCircle')).toBeUndefined();
  });

  // 48 dp is the smallest touch target. The slop must stay inside the card's padding: the card clips.
  it.each([360, 800])('gives the ✕ a 48 dp touch area inside the card padding at %i wide', (width) => {
    setWidth(width);
    setup({ testID: 'dlg' });

    const area = closeTouchArea();
    expect(area.size + area.top + area.bottom).toBeGreaterThanOrEqual(48);
    expect(area.size + area.left + area.right).toBeGreaterThanOrEqual(48);
    for (const side of [area.top, area.bottom, area.left, area.right]) {
      expect(side).toBeLessThanOrEqual(area.padding);
    }
  });

  it('uses the phone badge and padding at 360 wide', () => {
    setWidth(360);
    setup({ testID: 'dlg' });

    const icon = screen.UNSAFE_getByType(DangerTriangleIcon);
    expect(boxAbove(icon)?.width).toBe(dimens.confirmDialogBadge);
    expect(StyleSheet.flatten(screen.getByTestId('dlg').props.style).padding).toBe(dimens.confirmDialogPadding);
  });

  it('confirms and cancels through their own handlers', () => {
    const { onCancel, onConfirm } = setup();

    fireEvent.press(screen.getByRole('button', { name: 'Capture SOS' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('greys out Confirm when asked, and ignores a tap on it', () => {
    const { onCancel, onConfirm } = setup({ confirmDisabled: true });

    const confirm = screen.getByRole('button', { name: 'Capture SOS' });
    expect(confirm.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    fireEvent.press(confirm);
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(onConfirm).not.toHaveBeenCalled();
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
    expect(backgroundAbove(screen.UNSAFE_getByType(CheckCircleIcon))).toBe(colors.dialogSuccessBg);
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

  it("draws the given icon on the tone's badge, in place of the tone's own", () => {
    render(<ConfirmDialog visible tone="info" icon="login" title="Logout" message="Sure?" />);

    const names = screen.UNSAFE_getAllByType(AppIcon).map((node) => node.props.name);
    expect(names).toContain('login');
    expect(names).not.toContain('refresh');
  });

  it('error tone draws the red alert circle on the danger badge', () => {
    render(<ConfirmDialog visible tone="error" title="Sync Failed" message="Try again." />);

    const icon = screen
      .UNSAFE_getAllByType(AppIcon)
      .find((node) => node.props.name === 'dangerCircle');
    expect(icon).toBeTruthy();
    expect(icon!.props.color).toBe(colors.timelineSos);
    expect(backgroundAbove(icon!)).toBe(colors.dialogDangerBg);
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

  // Without transparent, Android adds its own dim on top of the backdrop.
  it('opens on a see-through window', () => {
    setup();

    expect(screen.UNSAFE_getByType(Modal).props.transparent).toBe(true);
  });

  it('draws Cancel as the secondary button: Figma grey outline and grey-700 label', () => {
    setup({ testID: 'dlg' });

    expect(StyleSheet.flatten(screen.getByTestId('dlg-cancel').props.style).borderColor).toBe(
      colors.buttonSecondaryBorderFigma,
    );
    expect(StyleSheet.flatten(screen.getByText('Cancel').props.style).color).toBe(
      colors.buttonSecondaryTextFigma,
    );
  });
});
