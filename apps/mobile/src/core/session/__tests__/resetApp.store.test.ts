import { resetApp } from '@/core/session/resetApp';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { pushBeforeReset } from '@/core/sync/syncUtils';
import { showToast } from '@/core/utils/toast';

jest.mock('@/core/sync/networkConnectivityManager', () => ({ hasInternet: jest.fn() }));
jest.mock('@/core/sync/syncUtils', () => ({ pushBeforeReset: jest.fn() }));
jest.mock('@/core/session/resetApp', () => ({ resetApp: jest.fn() }));
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('@/core/i18n', () => ({ i18n: { t: (key: string) => key } }));

import { useResetAppStore } from '../resetApp.store';

const online = hasInternet as jest.MockedFunction<typeof hasInternet>;
const push = pushBeforeReset as jest.MockedFunction<typeof pushBeforeReset>;
const wipe = resetApp as jest.MockedFunction<typeof resetApp>;
const toast = showToast as jest.MockedFunction<typeof showToast>;

describe('useResetAppStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useResetAppStore.setState({ status: 'idle' });
    online.mockResolvedValue(true);
    push.mockResolvedValue(true);
    wipe.mockResolvedValue(undefined);
  });

  it('says offline and pushes nothing when there is no internet', async () => {
    online.mockImplementation(async () => {
      expect(useResetAppStore.getState().status).toBe('idle');
      return false;
    });

    await useResetAppStore.getState().startReset();

    expect(useResetAppStore.getState().status).toBe('offline');
    expect(push).not.toHaveBeenCalled();
    expect(wipe).not.toHaveBeenCalled();
  });

  it('says the send failed and does not reset when the push did not go through', async () => {
    push.mockResolvedValue(false);

    await useResetAppStore.getState().startReset();

    expect(useResetAppStore.getState().status).toBe('sendFailed');
    expect(wipe).not.toHaveBeenCalled();
  });

  it('asks after a good push instead of wiping at once', async () => {
    await useResetAppStore.getState().startReset();

    expect(useResetAppStore.getState().status).toBe('confirming');
    expect(wipe).not.toHaveBeenCalled();
  });

  it('toasts, then wipes, when the question is answered yes', async () => {
    wipe.mockImplementation(async () => {
      expect(useResetAppStore.getState().status).toBe('resetting');
    });

    await useResetAppStore.getState().confirmReset();

    expect(toast).toHaveBeenCalledWith('resetApp.done', 'long');
    expect(toast.mock.invocationCallOrder[0]).toBeLessThan(wipe.mock.invocationCallOrder[0]);
    expect(wipe).toHaveBeenCalledTimes(1);
    expect(useResetAppStore.getState().status).toBe('idle');
  });

  it('goes back to idle, and wipes nothing, when the question is cancelled', () => {
    useResetAppStore.setState({ status: 'confirming' });

    useResetAppStore.getState().dismiss();

    expect(useResetAppStore.getState().status).toBe('idle');
    expect(wipe).not.toHaveBeenCalled();
  });

  it('shows sending while the push is still running', async () => {
    push.mockImplementation(async () => {
      expect(useResetAppStore.getState().status).toBe('sending');
      return true;
    });

    await useResetAppStore.getState().startReset();
  });

  it('goes back to idle when the offline message is dismissed', () => {
    useResetAppStore.setState({ status: 'offline' });

    useResetAppStore.getState().dismiss();

    expect(useResetAppStore.getState().status).toBe('idle');
  });

  it('goes back to idle when the send-failed message is dismissed', () => {
    useResetAppStore.setState({ status: 'sendFailed' });

    useResetAppStore.getState().dismiss();

    expect(useResetAppStore.getState().status).toBe('idle');
  });
});
