import '@/core/i18n';
import { Modal, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppIcon } from '../icons';
import { EndShiftOfflineDialog } from '../EndShiftOfflineDialog';

const TITLE = 'Internet connection lost!';
const MESSAGE =
  'You can access patient records, but adding or updating information is not possible until you are back online.';
const onClose = jest.fn();

function renderDialog(visible = true) {
  return render(<EndShiftOfflineDialog visible={visible} onClose={onClose} />);
}

describe('EndShiftOfflineDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the legacy title, message and one Ok button', () => {
    renderDialog();

    const texts = screen.UNSAFE_getAllByType(Text).map((node) => node.props.children);
    expect(texts).toEqual([TITLE, MESSAGE, 'Ok']);
  });

  it('closes on Ok', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Ok' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on the ✕', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on the back button, as the legacy dialog does', () => {
    renderDialog();

    screen.UNSAFE_getByType(Modal).props.onRequestClose();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing while it is not visible', () => {
    renderDialog(false);

    expect(screen.queryByText(TITLE)).toBeNull();
  });

  // The warning circle, as the logout question and Reset app's offline dialog.
  it('asks in the warning tone', () => {
    renderDialog();

    const icons = screen.UNSAFE_getAllByType(AppIcon);
    expect(icons.find((icon) => icon.props.name === 'dangerCircle')).toBeTruthy();
  });

  it('names its parts for QA', () => {
    renderDialog();

    expect(screen.getByTestId('end-shift-offline-dialog')).toBeTruthy();
    expect(screen.getByTestId('end-shift-offline-dialog-confirm')).toBeTruthy();
    expect(screen.getByTestId('end-shift-offline-dialog-close')).toBeTruthy();
  });
});
