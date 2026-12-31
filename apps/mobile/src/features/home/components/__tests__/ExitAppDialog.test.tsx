import '@/core/i18n';
import { Modal, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppIcon } from '@/core/ui/icons';
import { ExitAppDialog } from '../ExitAppDialog';

const QUESTION = 'Are you sure you want to EXIT?';
const onConfirm = jest.fn();
const onDismiss = jest.fn();

function renderDialog(visible = true) {
  return render(<ExitAppDialog visible={visible} onConfirm={onConfirm} onDismiss={onDismiss} />);
}

describe('ExitAppDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks the legacy question with Cancel and Yes', () => {
    renderDialog();

    expect(screen.getByText(QUESTION)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Yes' })).toBeTruthy();
  });

  it('draws no title, as the legacy: the only text is the question and the two buttons', () => {
    renderDialog();

    const texts = screen.UNSAFE_getAllByType(Text).map((node) => node.props.children);
    expect(texts).toEqual([QUESTION, 'Cancel', 'Yes']);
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

  it('dismisses on the ✕ without confirming', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cancels on the back button, as the legacy dialog does', () => {
    renderDialog();

    screen.UNSAFE_getByType(Modal).props.onRequestClose();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('renders nothing while it is not visible', () => {
    renderDialog(false);

    expect(screen.queryByText(QUESTION)).toBeNull();
  });

  // The warning circle, as the logout question: the legacy uses one dialog for both.
  it('asks in the warning tone', () => {
    renderDialog();

    const icons = screen.UNSAFE_getAllByType(AppIcon);
    expect(icons.find((icon) => icon.props.name === 'dangerCircle')).toBeTruthy();
  });

  it('names its parts for QA', () => {
    renderDialog();

    expect(screen.getByTestId('home-exit-dialog')).toBeTruthy();
    expect(screen.getByTestId('home-exit-dialog-cancel')).toBeTruthy();
    expect(screen.getByTestId('home-exit-dialog-confirm')).toBeTruthy();
  });
});
