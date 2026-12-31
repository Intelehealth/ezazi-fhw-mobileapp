import notifee, { AndroidImportance } from 'react-native-notify-kit';

import { logger } from '@/core/utils/logger';

import {
  cancelNotification,
  clearAllNotifications,
  openSavedTap,
  openTapOnce,
  showNotification,
  type NotificationKind,
} from '../notifications';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn().mockResolvedValue('id'),
    displayNotification: jest.fn().mockResolvedValue('id'),
    cancelNotification: jest.fn().mockResolvedValue(undefined),
    cancelDisplayedNotifications: jest.fn().mockResolvedValue(undefined),
    getInitialNotification: jest.fn().mockResolvedValue(null),
  },
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
}));
jest.mock('@/core/i18n', () => ({ i18n: { t: (key: string) => `t:${key}` } }));
jest.mock('@/core/utils/datetime', () => ({ nowMs: () => 1_700_000_000_000 }));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const KIND: NotificationKind = {
  name: 'testKind',
  id: 'test-id',
  channel: { id: 'test-v1', nameKey: 'test.channel', importance: AndroidImportance.HIGH, sound: 'default' },
};

/** The one argument of the first displayNotification call. */
function posted(): Record<string, unknown> {
  return (notifee.displayNotification as jest.Mock).mock.calls[0][0];
}

beforeEach(() => jest.clearAllMocks());

describe('showNotification', () => {
  it('creates the channel with its translated name, before it posts', async () => {
    await showNotification(KIND, { title: 'A title', body: 'A body' });

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: 'test-v1',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      name: 't:test.channel',
    });
    const created = (notifee.createChannel as jest.Mock).mock.invocationCallOrder[0];
    const shown = (notifee.displayNotification as jest.Mock).mock.invocationCallOrder[0];
    expect(created).toBeLessThan(shown);
  });

  it("posts the title and body with the kind's fixed id, so a new one replaces the last", async () => {
    await showNotification(KIND, { title: 'A title', body: 'A body' });

    expect(posted()).toMatchObject({ id: 'test-id', title: 'A title', body: 'A body' });
  });

  it('leaves the id out when the kind has none', async () => {
    await showNotification({ name: 'testKind', channel: KIND.channel }, { title: 'A title', body: 'A body' });

    expect(posted()).not.toHaveProperty('id');
  });

  it('lays the template, the channel sound, the kind and the call over each other, in that order', async () => {
    // The kind sets its own sound, so the test shows the kind is laid over the channel sound.
    const kind: NotificationKind = { ...KIND, android: { color: '#111111', showTimestamp: false, sound: 'kind-sound' } };

    await showNotification(kind, { title: 'A title', body: 'A body', android: { color: '#222222' } });

    expect(posted().android).toEqual({
      smallIcon: 'ic_notification',
      showTimestamp: false,
      sound: 'kind-sound',
      color: '#222222',
      channelId: 'test-v1',
    });
  });

  it('saves the kind, the time shown, the screen to open and its params in the data', async () => {
    await showNotification(KIND, { title: 'A title', body: 'A body', opens: 'Home', params: { patientUuid: 'p1' } });

    expect(posted().data).toEqual({ patientUuid: 'p1', kind: 'testKind', shownAt: '1700000000000', opens: 'Home' });
  });

  it('leaves opens out of the data when a tap opens no screen', async () => {
    await showNotification(KIND, { title: 'A title', body: 'A body' });

    expect(posted().data).not.toHaveProperty('opens');
  });

  it('puts no sound on the notification when its channel has none', async () => {
    const quiet: NotificationKind = {
      ...KIND,
      channel: { id: 'quiet-v1', nameKey: 'test.quiet', importance: AndroidImportance.LOW },
    };

    await showNotification(quiet, { title: 'A title', body: 'A body' });

    expect(posted().android).not.toHaveProperty('sound');
  });

  it('logs a failed post and does not throw', async () => {
    (notifee.displayNotification as jest.Mock).mockRejectedValueOnce(new Error('no permission'));

    await expect(showNotification(KIND, { title: 'A title', body: 'A body' })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('[notifications] could not show', 'testKind', expect.any(Error));
  });

  it('waits for the channel before it posts', async () => {
    let made: (id: string) => void = () => undefined;
    (notifee.createChannel as jest.Mock).mockReturnValueOnce(
      new Promise<string>((resolve) => {
        made = resolve;
      }),
    );

    const shown = showNotification(KIND, { title: 'A title', body: 'A body' });
    await Promise.resolve();
    expect(notifee.displayNotification).not.toHaveBeenCalled();

    made('id');
    await shown;
    expect(notifee.displayNotification).toHaveBeenCalledTimes(1);
  });

  it('logs a channel notify-kit refuses at once, posts nothing and does not throw', async () => {
    (notifee.createChannel as jest.Mock).mockImplementationOnce(() => {
      throw new Error('bad channel');
    });

    await expect(showNotification(KIND, { title: 'A title', body: 'A body' })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('[notifications] could not show', 'testKind', expect.any(Error));
    expect(notifee.displayNotification).not.toHaveBeenCalled();
  });

  it('logs a post notify-kit refuses at once and does not throw', async () => {
    (notifee.displayNotification as jest.Mock).mockImplementationOnce(() => {
      throw new Error('bad field');
    });

    await expect(showNotification(KIND, { title: 'A title', body: 'A body' })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('[notifications] could not show', 'testKind', expect.any(Error));
  });

  it('posts the title and body as plain text: notify-kit reads them as HTML, so & < > are escaped', async () => {
    await showNotification(KIND, { title: 'a <b> & c', body: 'Report to <Ward 3> & wait' });

    expect(posted()).toMatchObject({ title: 'a &lt;b&gt; &amp; c', body: 'Report to &lt;Ward 3&gt; &amp; wait' });
  });
});

describe('cancelNotification', () => {
  it('removes the notification with that id', async () => {
    await cancelNotification('test-id');

    expect(notifee.cancelNotification).toHaveBeenCalledWith('test-id');
  });

  it('logs a failed cancel and does not throw', async () => {
    (notifee.cancelNotification as jest.Mock).mockRejectedValueOnce(new Error('gone'));

    await expect(cancelNotification('test-id')).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('[notifications] could not cancel', 'test-id', expect.any(Error));
  });
});
// The list of opened taps lives for the whole file, so every case below uses its own shownAt.
describe('openTapOnce', () => {
  it('ignores a tap on a notification this layer did not post', () => {
    const onTap = jest.fn();

    openTapOnce(null, onTap);
    openTapOnce({ notification: { data: { other: 'x' } }, pressAction: { id: 'default' } }, onTap);

    expect(onTap).not.toHaveBeenCalled();
  });

  it('hands over the kind, the screen and the params, without the keys the layer uses', () => {
    const onTap = jest.fn();

    openTapOnce(
      {
        notification: { data: { kind: 'testKind', shownAt: '1', opens: 'Home', button: 'x', patientUuid: 'p1' } },
        pressAction: { id: 'default' },
      },
      onTap,
    );

    expect(onTap).toHaveBeenCalledWith({
      kind: 'testKind',
      shownAt: '1',
      buttonId: 'default',
      opens: 'Home',
      params: { patientUuid: 'p1' },
    });
  });

  it('opens the same tap only once', () => {
    const onTap = jest.fn();
    const found = { notification: { data: { kind: 'testKind', shownAt: '2' } }, pressAction: { id: 'default' } };

    openTapOnce(found, onTap);
    openTapOnce(found, onTap);

    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('opens a different button on the same notification', () => {
    const onTap = jest.fn();
    const data = { kind: 'testKind', shownAt: '3' };

    openTapOnce({ notification: { data }, pressAction: { id: 'default' } }, onTap);
    openTapOnce({ notification: { data }, pressAction: { id: 'reply' } }, onTap);

    expect(onTap).toHaveBeenCalledTimes(2);
    expect(onTap).toHaveBeenLastCalledWith(expect.objectContaining({ buttonId: 'reply' }));
  });

  it("treats a tap with no press action as the notification's own tap", () => {
    const onTap = jest.fn();

    openTapOnce({ notification: { data: { kind: 'testKind', shownAt: '4' } } }, onTap);

    expect(onTap).toHaveBeenCalledWith(expect.objectContaining({ buttonId: 'default' }));
  });
});

describe('openSavedTap', () => {
  it('opens the tap notify-kit saved', async () => {
    (notifee.getInitialNotification as jest.Mock).mockResolvedValueOnce({
      notification: { data: { kind: 'testKind', shownAt: '5' } },
      pressAction: { id: 'default' },
    });
    const onTap = jest.fn();

    await openSavedTap(onTap);

    expect(onTap).toHaveBeenCalledWith(expect.objectContaining({ kind: 'testKind', shownAt: '5' }));
  });

  it('does not open again the saved copy of a tap the foreground event already opened', async () => {
    const tap = { notification: { data: { kind: 'testKind', shownAt: '7' } }, pressAction: { id: 'default' } };
    (notifee.getInitialNotification as jest.Mock).mockResolvedValueOnce(tap);
    const onTap = jest.fn();

    openTapOnce(tap, onTap);
    await openSavedTap(onTap);

    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('ignores a saved copy with no press action (an old tap read back from the launch intent)', async () => {
    (notifee.getInitialNotification as jest.Mock).mockResolvedValueOnce({
      notification: { data: { kind: 'testKind', shownAt: '6' } },
    });
    const onTap = jest.fn();

    await openSavedTap(onTap);

    expect(onTap).not.toHaveBeenCalled();
  });

  it('does nothing when no tap is saved', async () => {
    const onTap = jest.fn();

    await openSavedTap(onTap);

    expect(onTap).not.toHaveBeenCalled();
  });

  it('logs a failed read and does not throw', async () => {
    (notifee.getInitialNotification as jest.Mock).mockRejectedValueOnce(new Error('no activity'));

    await expect(openSavedTap(jest.fn())).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith(
      '[notifications] could not read the tapped notification',
      expect.any(Error),
    );
  });
});

describe('clearAllNotifications', () => {
  it('removes every notification the app is showing', async () => {
    await clearAllNotifications();

    expect(notifee.cancelDisplayedNotifications).toHaveBeenCalledWith();
  });

  it('logs a failed clear and does not throw', async () => {
    (notifee.cancelDisplayedNotifications as jest.Mock).mockRejectedValueOnce(new Error('no service'));

    await expect(clearAllNotifications()).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('[notifications] could not clear', expect.any(Error));
  });
});
