import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Battery from 'expo-battery';
import { clearLowBattery, showLowBattery } from '@/core/services/notifications';
import { evaluateBatteryNow } from '../batteryGuard';
import { useBatteryGuardStore } from '../batteryGuard.store';
import {
  BATTERY_DIALOG_PENDING_KEY,
  BATTERY_DIALOG_SHOWN_KEY,
  BATTERY_LAST_NOTIFIED_PERCENT_KEY,
} from '../constants';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/core/services/notifications', () => ({
  showLowBattery: jest.fn().mockResolvedValue(undefined),
  clearLowBattery: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-battery', () => ({
  BatteryState: { UNKNOWN: 0, UNPLUGGED: 1, CHARGING: 2, FULL: 3, NOT_CHARGING: 4 },
  getPowerStateAsync: jest.fn(),
}));

jest.mock('@/core/i18n', () => ({
  i18n: { t: (key: string) => key },
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { UNKNOWN, UNPLUGGED, CHARGING, FULL, NOT_CHARGING } = Battery.BatteryState;

function setPower(percent: number, batteryState: Battery.BatteryState = UNPLUGGED): void {
  (Battery.getPowerStateAsync as jest.Mock).mockResolvedValue({
    batteryLevel: percent < 0 ? -1 : percent / 100,
    batteryState,
  });
}

describe('evaluateBatteryNow', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    useBatteryGuardStore.setState({ dialogVisible: false, dialogPercent: 0 });
  });

  it.each([
    ['CHARGING', CHARGING],
    ['FULL', FULL],
    ['NOT_CHARGING', NOT_CHARGING],
  ])('treats %s as plugged in: clears the alert state, shows nothing', async (_label, state) => {
    await AsyncStorage.multiSet([
      [BATTERY_DIALOG_SHOWN_KEY, 'true'],
      [BATTERY_DIALOG_PENDING_KEY, '33'],
      [BATTERY_LAST_NOTIFIED_PERCENT_KEY, '33'],
    ]);
    setPower(20, state);

    await evaluateBatteryNow();

    expect(clearLowBattery).toHaveBeenCalledTimes(1);
    expect(showLowBattery).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(BATTERY_DIALOG_SHOWN_KEY)).toBe('false');
    expect(await AsyncStorage.getItem(BATTERY_DIALOG_PENDING_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(BATTERY_LAST_NOTIFIED_PERCENT_KEY)).toBeNull();
  });

  it('does nothing when the level is unknown (-1)', async () => {
    setPower(-1, UNKNOWN);

    await evaluateBatteryNow();

    expect(showLowBattery).not.toHaveBeenCalled();
    expect(useBatteryGuardStore.getState().dialogVisible).toBe(false);
  });

  it('does nothing above the 35% dialog threshold', async () => {
    setPower(36);

    await evaluateBatteryNow();

    expect(showLowBattery).not.toHaveBeenCalled();
    expect(useBatteryGuardStore.getState().dialogVisible).toBe(false);
  });

  it('at exactly 35%: shows the one-time dialog, persists it as pending, and posts a quiet dismissable warning', async () => {
    setPower(35);

    await evaluateBatteryNow();

    expect(useBatteryGuardStore.getState()).toMatchObject({ dialogVisible: true, dialogPercent: 35 });
    expect(await AsyncStorage.getItem(BATTERY_DIALOG_SHOWN_KEY)).toBe('true');
    expect(await AsyncStorage.getItem(BATTERY_DIALOG_PENDING_KEY)).toBe('35');
    expect(showLowBattery).toHaveBeenLastCalledWith(35, { loud: false, ongoing: false });
  });

  it('does not show the dialog a second time once it has been shown', async () => {
    setPower(35);
    await evaluateBatteryNow();
    useBatteryGuardStore.getState().hideDialog();

    setPower(34);
    await evaluateBatteryNow();

    expect(useBatteryGuardStore.getState().dialogVisible).toBe(false);
  });

  it('does not re-post the notification when the percent has not changed', async () => {
    setPower(33);
    await evaluateBatteryNow();
    await evaluateBatteryNow();

    expect(showLowBattery).toHaveBeenCalledTimes(1);
  });

  it('posts one notification per 1% step', async () => {
    for (const percent of [34, 33, 32]) {
      setPower(percent);
      await evaluateBatteryNow();
    }

    expect(showLowBattery).toHaveBeenCalledTimes(3);
  });

  it.each([30, 20, 10])('at the %i%% milestone: loud and ongoing', async (percent) => {
    setPower(percent);

    await evaluateBatteryNow();

    expect(showLowBattery).toHaveBeenLastCalledWith(percent, { loud: true, ongoing: true });
  });

  it('below 30% between milestones: quiet, but still ongoing', async () => {
    setPower(29);

    await evaluateBatteryNow();

    expect(showLowBattery).toHaveBeenLastCalledWith(29, { loud: false, ongoing: true });
  });

  it('a sound level passed between two checks (5 minutes apart) still sounds', async () => {
    await AsyncStorage.setItem(BATTERY_LAST_NOTIFIED_PERCENT_KEY, '31');
    setPower(29);

    await evaluateBatteryNow();

    expect(showLowBattery).toHaveBeenLastCalledWith(29, { loud: true, ongoing: true });
  });

  it('does not sound again for a level already warned below', async () => {
    await AsyncStorage.setItem(BATTERY_LAST_NOTIFIED_PERCENT_KEY, '29');
    setPower(28);

    await evaluateBatteryNow();

    expect(showLowBattery).toHaveBeenLastCalledWith(28, { loud: false, ongoing: true });
  });
});
