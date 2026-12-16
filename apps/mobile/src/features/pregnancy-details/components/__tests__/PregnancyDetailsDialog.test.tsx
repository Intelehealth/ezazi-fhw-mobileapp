import '@/core/i18n';
import type { ComponentProps } from 'react';
import { Modal } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PregnancyDetailsDialog } from '../PregnancyDetailsDialog';

const BODY =
  'Nothing you have entered on this screen has been saved yet. If you go back now, all of it will be lost.';
const onConfirm = jest.fn();
const onDismiss = jest.fn();

function renderDialog(props: Partial<ComponentProps<typeof PregnancyDetailsDialog>> = {}) {
  return render(
    <PregnancyDetailsDialog
      visible
      body={BODY}
      confirmLabel="Confirm"
      dismissLabel="Cancel"
      onConfirm={onConfirm}
      onDismiss={onDismiss}
      {...props}
    />,
  );
}

describe('PregnancyDetailsDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the body and both answers, and no title when none is given', () => {
    renderDialog();

    expect(screen.getByText(BODY)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.queryByRole('header')).toBeNull();
  });

  it('shows the title it is given', () => {
    renderDialog({
      title: 'Warning',
      confirmLabel: 'Confirm & Submit',
      dismissLabel: 'Review Details',
    });

    expect(screen.getByRole('header', { name: 'Warning' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirm & Submit' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review Details' })).toBeTruthy();
  });

  it('confirms only on the confirm button', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses on the dismiss button without confirming', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('treats the X as dismiss', () => {
    renderDialog();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('ignores hardware back, as the legacy dialog does', () => {
    renderDialog();

    fireEvent(screen.UNSAFE_getByType(Modal), 'requestClose');

    expect(onDismiss).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('renders nothing while it is not visible', () => {
    renderDialog({ visible: false });

    expect(screen.queryByText(BODY)).toBeNull();
  });
});
