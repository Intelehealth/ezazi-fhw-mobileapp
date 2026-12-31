import notifee, { AndroidNotificationSetting } from 'react-native-notify-kit';

/**
 * Exact alarms ("Alarms & reminders"). Without them every card alarm is inexact and can be minutes late
 * (2026-11-01 device run). It is not a runtime permission: Android only lets the user switch it on in its
 * settings page, which Play allows an app to open. The splash screen requires it, as Android does since
 * da07197 (2026-11-03).
 */
export async function isExactAlarmAllowed(): Promise<boolean> {
  const settings = await notifee.getNotificationSettings();
  // Below Android 12 there is no such setting and notify-kit reports ENABLED: only DISABLED means no.
  return settings.android.alarm !== AndroidNotificationSetting.DISABLED;
}

/**
 * Opens eZAZI's "Alarms & reminders" settings page. notify-kit resolves even when the page did not open (it only logs
 * that, and does nothing below Android 12): a caller waits for the app to come back, with a timeout.
 */
export async function openExactAlarmSettings(): Promise<void> {
  await notifee.openAlarmPermissionSettings();
}

/** Cancels scheduled notifications by id (the old monitor's alarms, on login). A failure reaches the caller. */
export async function cancelOldScheduledAlarms(ids: string[]): Promise<void> {
  await notifee.cancelTriggerNotifications(ids);
}
