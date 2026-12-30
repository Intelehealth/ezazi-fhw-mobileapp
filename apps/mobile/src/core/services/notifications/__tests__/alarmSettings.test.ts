import notifee from 'react-native-notify-kit';

import { cancelOldScheduledAlarms, isExactAlarmAllowed, openExactAlarmSettings } from '../alarmSettings';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    getNotificationSettings: jest.fn(),
    openAlarmPermissionSettings: jest.fn().mockResolvedValue(undefined),
    cancelTriggerNotifications: jest.fn().mockResolvedValue(undefined),
  },
  AndroidNotificationSetting: { NOT_SUPPORTED: -1, DISABLED: 0, ENABLED: 1 },
}));

const alarm = (value: number) =>
  (notifee.getNotificationSettings as jest.Mock).mockResolvedValue({ android: { alarm: value } });

beforeEach(() => jest.clearAllMocks());

describe('isExactAlarmAllowed', () => {
  it('treats only DISABLED as not allowed (NOT_SUPPORTED is an Android without the setting)', async () => {
    alarm(0);
    expect(await isExactAlarmAllowed()).toBe(false);
    alarm(1);
    expect(await isExactAlarmAllowed()).toBe(true);
    alarm(-1);
    expect(await isExactAlarmAllowed()).toBe(true);
  });

  it('passes a failed read on to the caller', async () => {
    (notifee.getNotificationSettings as jest.Mock).mockRejectedValueOnce(new Error('no module'));

    await expect(isExactAlarmAllowed()).rejects.toThrow('no module');
  });
});

describe('openExactAlarmSettings', () => {
  it('opens the "Alarms & reminders" page', async () => {
    await openExactAlarmSettings();

    expect(notifee.openAlarmPermissionSettings).toHaveBeenCalledTimes(1);
  });

  it('passes a failed open on to the caller', async () => {
    (notifee.openAlarmPermissionSettings as jest.Mock).mockRejectedValueOnce(new Error('no activity'));

    await expect(openExactAlarmSettings()).rejects.toThrow('no activity');
  });
});

describe('cancelOldScheduledAlarms', () => {
  it('cancels the scheduled notifications with those ids', async () => {
    await cancelOldScheduledAlarms(['old-a', 'old-b']);

    expect(notifee.cancelTriggerNotifications).toHaveBeenCalledWith(['old-a', 'old-b']);
  });

  it('passes a failed cancel on to the caller', async () => {
    (notifee.cancelTriggerNotifications as jest.Mock).mockRejectedValueOnce(new Error('no service'));

    await expect(cancelOldScheduledAlarms(['old-a'])).rejects.toThrow('no service');
  });
});
