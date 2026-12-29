import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ResetStatus } from '@/core/session/resetApp.store';
import { ResetAppDialogsHost } from '../ResetAppDialogsHost';

let mockState: { status: ResetStatus; progress: number; exiting: boolean } = {
  status: 'idle',
  progress: 0,
  exiting: false,
};
const mockSyncAndExit = jest.fn();
const mockExitApp = jest.fn();
const mockDismiss = jest.fn();
jest.mock('@/core/session/resetApp.store', () => ({
  useResetAppStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({
      ...mockState,
      syncAndExit: mockSyncAndExit,
      exitApp: mockExitApp,
      dismiss: mockDismiss,
    }),
}));

describe('ResetAppDialogsHost', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockState = { status: 'idle', progress: 0, exiting: false };
  });

  it('shows no dialog while the store is idle', () => {
    render(<ResetAppDialogsHost />);

    expect(screen.queryByTestId('reset-app-ask')).toBeNull();
    expect(screen.queryByTestId('reset-app-synced')).toBeNull();
  });

  it('syncs on Sync & Exit, and closes on Go Back', () => {
    mockState = { ...mockState, status: 'asking' };
    render(<ResetAppDialogsHost />);

    fireEvent.press(screen.getByTestId('reset-app-ask-confirm'));
    fireEvent.press(screen.getByTestId('reset-app-ask-cancel'));

    expect(mockSyncAndExit).toHaveBeenCalledTimes(1);
    expect(mockDismiss).toHaveBeenCalledTimes(1);
  });

  it('draws the store progress while syncing', () => {
    mockState = { ...mockState, status: 'syncing', progress: 0.5 };
    render(<ResetAppDialogsHost />);

    expect(screen.getByTestId('reset-app-progress').props.accessibilityValue.now).toBe(50);
  });

  it('exits on Exit App', () => {
    mockState = { ...mockState, status: 'synced' };
    render(<ResetAppDialogsHost />);

    fireEvent.press(screen.getByTestId('reset-app-synced-confirm'));

    expect(mockExitApp).toHaveBeenCalledTimes(1);
  });

  it('passes the wipe on, so Exit App is greyed out', () => {
    mockState = { ...mockState, status: 'synced', exiting: true };
    render(<ResetAppDialogsHost />);

    fireEvent.press(screen.getByTestId('reset-app-synced-confirm'));

    expect(mockExitApp).not.toHaveBeenCalled();
  });
});
