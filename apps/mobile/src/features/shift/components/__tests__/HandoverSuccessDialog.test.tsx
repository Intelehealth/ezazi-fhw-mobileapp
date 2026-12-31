import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/core/config/theme';
import { CheckCircleIcon } from '@/core/ui/icons';
import { HandoverSuccessDialog } from '../HandoverSuccessDialog';

describe('HandoverSuccessDialog', () => {
  it('shows the title and the line with the nurse name', () => {
    render(<HandoverSuccessDialog visible nurseName="Asha Thapa" onLogout={jest.fn()} />);

    expect(screen.getByText('Handover Successful')).toBeTruthy();
    expect(
      screen.getByText('Selected patients have been successfully transferred to Asha Thapa.'),
    ).toBeTruthy();
  });

  it('Logout calls onLogout once', () => {
    const onLogout = jest.fn();
    render(<HandoverSuccessDialog visible nurseName="Asha Thapa" onLogout={onLogout} />);

    fireEvent.press(screen.getByRole('button', { name: 'Logout' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('draws the green tick on the success badge', () => {
    render(<HandoverSuccessDialog visible nurseName="Asha Thapa" onLogout={jest.fn()} />);

    let badge = screen.UNSAFE_getByType(CheckCircleIcon).parent;
    while (badge && StyleSheet.flatten(badge.props.style)?.backgroundColor === undefined) {
      badge = badge.parent;
    }
    expect(StyleSheet.flatten(badge!.props.style).backgroundColor).toBe(colors.dialogSuccessBg);
  });

  it('renders nothing while hidden', () => {
    render(<HandoverSuccessDialog visible={false} nurseName="Asha Thapa" onLogout={jest.fn()} />);

    expect(screen.queryByText('Handover Successful')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Logout' })).toBeNull();
  });

  it('no ✕ without a close handler', () => {
    render(<HandoverSuccessDialog visible nurseName="Asha Thapa" onLogout={jest.fn()} />);

    expect(screen.queryByLabelText('Close dialog')).toBeNull();
  });

  it('with a close handler, the ✕ shows and closes', () => {
    const onClose = jest.fn();
    render(
      <HandoverSuccessDialog
        visible
        nurseName="Asha Thapa"
        onLogout={jest.fn()}
        onClose={onClose}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
