import { resetApp } from '@/core/session/resetApp';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { hasPendingPush, pushBeforeReset } from '@/core/sync/syncUtils';

jest.mock('@/core/sync/networkConnectivityManager', () => ({ hasInternet: jest.fn() }));
jest.mock('@/core/sync/syncUtils', () => ({
  hasPendingPush: jest.fn(),
  pushBeforeReset: jest.fn(),
}));
jest.mock('@/core/session/resetApp', () => ({ resetApp: jest.fn() }));

import { useResetAppStore } from '../resetApp.store';

const online = hasInternet as jest.MockedFunction<typeof hasInternet>;
const pending = hasPendingPush as jest.MockedFunction<typeof hasPendingPush>;
const push = pushBeforeReset as jest.MockedFunction<typeof pushBeforeReset>;
const wipe = resetApp as jest.MockedFunction<typeof resetApp>;
const state = () => useResetAppStore.getState();
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('useResetAppStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Sync & Exit is tapped on Reset App?, so most tests start there.
    useResetAppStore.setState({ status: 'asking', progress: 0, exiting: false });
    online.mockResolvedValue(true);
    pending.mockResolvedValue(true);
    push.mockResolvedValue(true);
    wipe.mockResolvedValue(undefined);
  });

  it('asks first, and checks and sends nothing yet', async () => {
    useResetAppStore.setState({ status: 'idle' });

    await state().startReset();

    expect(state().status).toBe('asking');
    expect(pending).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('shows the sync and its progress, then success, after Sync & Exit', async () => {
    push.mockImplementation(async (onRowsSent) => {
      expect(state()).toMatchObject({ status: 'syncing', progress: 0 });
      onRowsSent?.();
      expect(state().progress).toBe(0.5);
      return true;
    });

    await state().syncAndExit();

    expect(state()).toMatchObject({ status: 'synced', progress: 1 });
    expect(wipe).not.toHaveBeenCalled();
  });

  it('says nothing waits, and sends nothing, when nothing waits', async () => {
    pending.mockResolvedValue(false);

    await state().syncAndExit();

    expect(state().status).toBe('nothingToSync');
    expect(push).not.toHaveBeenCalled();
  });

  // Offline never resets, even with nothing to send (Arpan, 2026-12-09).
  it('says the sync failed with no internet, even when nothing waits', async () => {
    online.mockResolvedValue(false);
    pending.mockResolvedValue(false);

    await state().syncAndExit();

    expect(state().status).toBe('syncFailed');
  });

  it('stays closed when Go Back is tapped during the checks', async () => {
    online.mockImplementation(async () => {
      state().dismiss();
      return true;
    });

    await state().syncAndExit();

    expect(state().status).toBe('idle');
    expect(push).not.toHaveBeenCalled();
  });

  it('says the sync failed, and sends nothing, with no internet', async () => {
    online.mockResolvedValue(false);

    await state().syncAndExit();

    expect(state().status).toBe('syncFailed');
    expect(push).not.toHaveBeenCalled();
  });

  it('says the sync failed, and wipes nothing, when the push did not go through', async () => {
    push.mockResolvedValue(false);

    await state().syncAndExit();

    expect(state().status).toBe('syncFailed');
    expect(wipe).not.toHaveBeenCalled();
  });

  it('succeeds on Retry Sync after a failed sync', async () => {
    push.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    await state().syncAndExit();
    expect(state().status).toBe('syncFailed');

    await state().syncAndExit();
    expect(state().status).toBe('synced');
  });

  it('runs one sync when Sync & Exit is tapped twice', async () => {
    let finish: (sent: boolean) => void = () => undefined;
    push.mockReturnValue(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );

    const first = state().syncAndExit();
    await state().syncAndExit();
    await settle();
    finish(true);
    await first;

    expect(pending).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('shows the running sync again when Reset app is reopened during it', async () => {
    push.mockImplementation(async () => {
      state().dismiss();
      await state().startReset();
      expect(state().status).toBe('syncing');
      return true;
    });

    await state().syncAndExit();

    expect(state().status).toBe('synced');
  });

  it('shows nothing more when the dialog was closed during the sync', async () => {
    push.mockImplementation(async () => {
      state().dismiss();
      return true;
    });

    await state().syncAndExit();

    expect(state().status).toBe('idle');
  });

  it('wipes, and so leaves the app, on Exit App', async () => {
    useResetAppStore.setState({ status: 'synced' });
    wipe.mockImplementation(async () => {
      expect(state().exiting).toBe(true);
    });

    await state().exitApp();

    expect(wipe).toHaveBeenCalledTimes(1);
  });

  it('wipes once when Exit App is tapped twice', async () => {
    useResetAppStore.setState({ status: 'synced' });
    let finish: () => void = () => undefined;
    wipe.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );

    const first = state().exitApp();
    await state().exitApp();
    finish();
    await first;

    expect(wipe).toHaveBeenCalledTimes(1);
  });

  it('closes on Go Back, Cancel or the ✕, and wipes nothing', () => {
    useResetAppStore.setState({ status: 'asking' });

    state().dismiss();

    expect(state().status).toBe('idle');
    expect(wipe).not.toHaveBeenCalled();
  });

  it('does not close while the wipe runs', () => {
    useResetAppStore.setState({ status: 'synced', exiting: true });

    state().dismiss();

    expect(state().status).toBe('synced');
  });
});
