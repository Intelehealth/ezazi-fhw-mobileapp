import notifee from 'react-native-notify-kit';

import { logger } from '@/core/utils/logger';

import { clearLowBattery, showLowBattery } from '../lowBattery';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn().mockResolvedValue('id'),
    displayNotification: jest.fn().mockResolvedValue('id'),
    cancelNotification: jest.fn().mockResolvedValue(undefined),
  },
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
}));
jest.mock('@/core/i18n', () => ({
  i18n: {
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `t:${key}:${JSON.stringify(options)}` : `t:${key}`,
  },
}));
jest.mock('@/core/utils/datetime', () => ({ nowMs: () => 1_700_000_000_000 }));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

/** The one argument of the first displayNotification call. */
function posted(): Record<string, unknown> {
  return (notifee.displayNotification as jest.Mock).mock.calls[0][0];
}

beforeEach(() => jest.clearAllMocks());

describe('showLowBattery', () => {
  it('quiet: the silent low channel, and the warning can be swiped away', async () => {
    await showLowBattery(33, { loud: false, ongoing: false });

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: 'battery-warning',
      importance: 2,
      name: 't:batteryGuard.channel.silent',
    });
    expect(posted()).toEqual({
      id: 'battery-warning',
      title: 't:batteryGuard.notification.title',
      body: 't:batteryGuard.notification.body:{"percent":33}',
      data: { kind: 'lowBattery', shownAt: '1700000000000' },
      android: {
        smallIcon: 'ic_notification',
        showTimestamp: true,
        ongoing: false,
        autoCancel: true,
        channelId: 'battery-warning',
      },
    });
  });

  it('loud: the default channel with the phone sound and vibration, and the warning stays', async () => {
    await showLowBattery(30, { loud: true, ongoing: true });

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: 'battery-warning-alert',
      importance: 3,
      sound: 'default',
      vibration: true,
      name: 't:batteryGuard.channel.urgent',
    });
    expect(posted()).toMatchObject({ id: 'battery-warning' });
    expect(posted().android).toEqual({
      smallIcon: 'ic_notification',
      showTimestamp: true,
      sound: 'default',
      ongoing: true,
      autoCancel: false,
      channelId: 'battery-warning-alert',
    });
  });

  it('quiet but ongoing (below 30% between the sound levels): the silent channel, and Clear all keeps it', async () => {
    await showLowBattery(29, { loud: false, ongoing: true });

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: 'battery-warning',
      importance: 2,
      name: 't:batteryGuard.channel.silent',
    });
    expect(posted().android).toEqual({
      smallIcon: 'ic_notification',
      showTimestamp: true,
      ongoing: true,
      autoCancel: false,
      channelId: 'battery-warning',
    });
  });

  it('never throws: a failed post is logged', async () => {
    (notifee.displayNotification as jest.Mock).mockRejectedValueOnce(new Error('no permission'));

    await expect(showLowBattery(33, { loud: false, ongoing: false })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('[notifications] could not show', 'lowBattery', expect.any(Error));
  });
});

describe('clearLowBattery', () => {
  it('removes the low-battery warning', async () => {
    await clearLowBattery();

    expect(notifee.cancelNotification).toHaveBeenCalledWith('battery-warning');
  });
});
