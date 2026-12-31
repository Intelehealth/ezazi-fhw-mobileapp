import { AndroidImportance } from 'react-native-notify-kit';

import { i18n } from '@/core/i18n';

import { cancelNotification, showNotification, type NotificationKind } from './notifications';

// Kaveri's two channels, moved from batteryGuard: Android fixes a channel's sound and vibration when it
// is made, so quiet and loud warnings swap channels under the same notification id.
const LOW_BATTERY_ID = 'battery-warning';

const BATTERY_QUIET: NotificationKind = {
  name: 'lowBattery',
  id: LOW_BATTERY_ID,
  channel: { id: 'battery-warning', nameKey: 'batteryGuard.channel.silent', importance: AndroidImportance.LOW },
};

const BATTERY_LOUD: NotificationKind = {
  name: 'lowBattery',
  id: LOW_BATTERY_ID,
  channel: {
    id: 'battery-warning-alert',
    nameKey: 'batteryGuard.channel.urgent',
    importance: AndroidImportance.DEFAULT,
    sound: 'default',
    vibration: true,
  },
};

/**
 * The low-battery warning; batteryGuard decides when. Loud plays a sound. Ongoing: Clear all and the lock screen keep
 * it; from Android 14 a swipe still removes it (batteryGuard posts it again when the percentage changes).
 */
export async function showLowBattery(
  percent: number,
  { loud, ongoing }: { loud: boolean; ongoing: boolean },
): Promise<void> {
  await showNotification(loud ? BATTERY_LOUD : BATTERY_QUIET, {
    title: i18n.t('batteryGuard.notification.title'),
    body: i18n.t('batteryGuard.notification.body', { percent }),
    android: { ongoing, autoCancel: !ongoing },
  });
}

/** Removes the low-battery warning (plugged in, or logout). */
export async function clearLowBattery(): Promise<void> {
  await cancelNotification(LOW_BATTERY_ID);
}
