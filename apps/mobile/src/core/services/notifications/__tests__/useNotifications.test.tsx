import { act, renderHook } from '@testing-library/react-native';
import notifee, { EventType } from 'react-native-notify-kit';

import { onAppForeground } from '@/core/utils/permissions';

import * as publicApi from '../index';
import { useNotifications } from '../index';
import { clearAllNotifications, openSavedTap, openTapOnce } from '../notifications';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: { onForegroundEvent: jest.fn() },
  EventType: { DISMISSED: 0, PRESS: 1, ACTION_PRESS: 2, DELIVERED: 3 },
  // The type files index.ts re-exports read it when they load.
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
}));
jest.mock('@/core/utils/permissions', () => ({ onAppForeground: jest.fn() }));
jest.mock('../notifications', () => ({
  clearAllNotifications: jest.fn().mockResolvedValue(undefined),
  openSavedTap: jest.fn().mockResolvedValue(undefined),
  openTapOnce: jest.fn(),
}));

const stopEvents = jest.fn();
const stopForeground = jest.fn();
const onTap = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (notifee.onForegroundEvent as jest.Mock).mockReturnValue(stopEvents);
  (onAppForeground as jest.Mock).mockReturnValue(stopForeground);
});

/** The listener the hook gave notify-kit. */
function foregroundListener(): (event: { type: number; detail: unknown }) => void {
  return (notifee.onForegroundEvent as jest.Mock).mock.calls[0][0];
}

describe('the public exports', () => {
  it('exports the hook and never the private engine', () => {
    expect(Object.keys(publicApi).sort()).toEqual([
      'PATIENTS_SHIFTED_KIND',
      'SERVER_MESSAGE_KIND',
      'cancelOldScheduledAlarms',
      'clearLowBattery',
      'isExactAlarmAllowed',
      'openExactAlarmSettings',
      'registerNotificationEvents',
      'showLowBattery',
      'showNewCardAlert',
      'showPatientsShifted',
      'showServerMessage',
      'useNotifications',
    ]);
    expect(publicApi).toHaveProperty('useNotifications');
    for (const engine of [
      'showNotification',
      'cancelNotification',
      'clearAllNotifications',
      'openTapOnce',
      'openSavedTap',
      'TRAY_TEMPLATE',
    ]) {
      expect(publicApi).not.toHaveProperty(engine);
    }
  });
});

describe('useNotifications', () => {
  it('does nothing while disabled', () => {
    renderHook(() => useNotifications(false, onTap));

    expect(openSavedTap).not.toHaveBeenCalled();
    expect(notifee.onForegroundEvent).not.toHaveBeenCalled();
    expect(onAppForeground).not.toHaveBeenCalled();
    expect(clearAllNotifications).not.toHaveBeenCalled();
  });

  it('reads the saved tap once and listens for taps once enabled', () => {
    renderHook(() => useNotifications(true, onTap));

    expect(openSavedTap).toHaveBeenCalledTimes(1);
    expect(openSavedTap).toHaveBeenCalledWith(onTap);
    expect(notifee.onForegroundEvent).toHaveBeenCalledTimes(1);
    expect(onAppForeground).toHaveBeenCalledTimes(1);
  });

  it('opens a tap or a button press made while the app is open, and nothing else', () => {
    renderHook(() => useNotifications(true, onTap));
    // A different detail per event, so the test sees which events were passed on, not only how many.
    const press = { notification: { data: { kind: 'testKind', shownAt: '1' } }, pressAction: { id: 'default' } };
    const button = { notification: { data: { kind: 'testKind', shownAt: '2' } }, pressAction: { id: 'snooze' } };
    const delivered = { notification: { data: { kind: 'testKind', shownAt: '3' } } };
    const dismissed = { notification: { data: { kind: 'testKind', shownAt: '4' } } };

    foregroundListener()({ type: EventType.PRESS, detail: press });
    foregroundListener()({ type: EventType.ACTION_PRESS, detail: button });
    foregroundListener()({ type: EventType.DELIVERED, detail: delivered });
    foregroundListener()({ type: EventType.DISMISSED, detail: dismissed });

    expect(openTapOnce).toHaveBeenCalledTimes(2);
    expect(openTapOnce).toHaveBeenNthCalledWith(1, press, onTap);
    expect(openTapOnce).toHaveBeenNthCalledWith(2, button, onTap);
  });

  it('reads the saved tap again each time the app comes back to the front', () => {
    renderHook(() => useNotifications(true, onTap));
    const backToFront = (onAppForeground as jest.Mock).mock.calls[0][0] as () => void;

    backToFront();

    expect(openSavedTap).toHaveBeenCalledTimes(2);
    expect(openSavedTap).toHaveBeenLastCalledWith(onTap);
  });

  it('clears every notification and stops listening at logout', async () => {
    const { rerender } = renderHook(({ enabled }: { enabled: boolean }) => useNotifications(enabled, onTap), {
      initialProps: { enabled: true },
    });

    await act(async () => {
      rerender({ enabled: false });
    });

    expect(clearAllNotifications).toHaveBeenCalledTimes(1);
    expect(stopEvents).toHaveBeenCalledTimes(1);
    expect(stopForeground).toHaveBeenCalledTimes(1);
  });

  it('clears at every logout and never when it turns on (logout, login, logout in one app run)', async () => {
    const { rerender } = renderHook(({ enabled }: { enabled: boolean }) => useNotifications(enabled, onTap), {
      initialProps: { enabled: false },
    });

    await act(async () => {
      rerender({ enabled: true });
    });
    expect(clearAllNotifications).not.toHaveBeenCalled();

    await act(async () => {
      rerender({ enabled: false });
    });
    expect(clearAllNotifications).toHaveBeenCalledTimes(1);

    await act(async () => {
      rerender({ enabled: true });
    });
    await act(async () => {
      rerender({ enabled: false });
    });
    expect(clearAllNotifications).toHaveBeenCalledTimes(2);
  });

  it('stops listening but keeps the notifications when it unmounts while logged in', async () => {
    const { unmount } = renderHook(() => useNotifications(true, onTap));

    await act(async () => {
      unmount();
    });

    expect(stopEvents).toHaveBeenCalledTimes(1);
    expect(stopForeground).toHaveBeenCalledTimes(1);
    expect(clearAllNotifications).not.toHaveBeenCalled();
  });
});
