import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { TransferringDialog } from '../TransferringDialog';

const fill = () => StyleSheet.flatten(screen.getByTestId('transfer-bar-fill').props.style);

describe('TransferringDialog', () => {
  it('shows the title and the message, and no button', () => {
    render(<TransferringDialog visible progress={0.32} />);

    expect(screen.getByText('Transferring Patients')).toBeTruthy();
    expect(
      screen.getByText('Please wait while the selected patients are transferred.'),
    ).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('fills the bar to the progress, and tells the screen reader', () => {
    render(<TransferringDialog visible progress={0.32} />);

    expect(fill().width).toBe('32%');
    const bar = screen.getByTestId('transfer-bar');
    expect(bar.props.accessibilityRole).toBe('progressbar');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 32 });
  });

  it('keeps the progress between 0 and 1', () => {
    const { rerender } = render(<TransferringDialog visible progress={1.5} />);
    expect(fill().width).toBe('100%');

    rerender(<TransferringDialog visible progress={-1} />);
    expect(fill().width).toBe('0%');
  });

  it('a ✕ only when a close handler is given', () => {
    const { rerender } = render(<TransferringDialog visible progress={0.5} />);
    expect(screen.queryByLabelText('Close dialog')).toBeNull();

    const onClose = jest.fn();
    rerender(<TransferringDialog visible progress={0.5} onClose={onClose} />);
    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
