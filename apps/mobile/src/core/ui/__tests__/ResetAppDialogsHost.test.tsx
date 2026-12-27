import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ResetStatus } from '@/core/session/resetApp.store';
import { ResetAppDialogsHost } from '../ResetAppDialogsHost';

let mockStatus: ResetStatus = 'idle';
const mockConfirmReset = jest.fn();
const mockDismiss = jest.fn();
jest.mock('@/core/session/resetApp.store', () => ({
  useResetAppStore: (
    select: (s: { status: string; confirmReset: () => void; dismiss: () => void }) => unknown,
  ) => select({ status: mockStatus, confirmReset: mockConfirmReset, dismiss: mockDismiss }),
}));

describe('ResetAppDialogsHost', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStatus = 'idle';
  });

  it('shows no dialog while the store is idle', () => {
    render(<ResetAppDialogsHost />);

    expect(screen.queryByTestId('reset-app-confirm')).toBeNull();
    expect(screen.queryByTestId('reset-app-offline')).toBeNull();
  });

  it('asks the question while the store is confirming, and Yes resets', () => {
    mockStatus = 'confirming';
    render(<ResetAppDialogsHost />);

    fireEvent.press(screen.getByTestId('reset-app-confirm-confirm'));

    expect(mockConfirmReset).toHaveBeenCalledTimes(1);
    expect(mockDismiss).not.toHaveBeenCalled();
  });

  it('dismisses on Cancel without resetting', () => {
    mockStatus = 'confirming';
    render(<ResetAppDialogsHost />);

    fireEvent.press(screen.getByTestId('reset-app-confirm-cancel'));

    expect(mockDismiss).toHaveBeenCalledTimes(1);
    expect(mockConfirmReset).not.toHaveBeenCalled();
  });

  it('dismisses the offline dialog on OK', () => {
    mockStatus = 'offline';
    render(<ResetAppDialogsHost />);

    fireEvent.press(screen.getByTestId('reset-app-offline-confirm'));

    expect(mockDismiss).toHaveBeenCalledTimes(1);
  });
});
