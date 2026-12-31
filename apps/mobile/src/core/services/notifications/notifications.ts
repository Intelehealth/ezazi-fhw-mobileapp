// The engine, private to this folder: the app calls the one function per type that index.ts exports.
import notifee, { type AndroidChannel, type EventDetail, type NotificationAndroid } from 'react-native-notify-kit';

import { i18n } from '@/core/i18n';
import { nowMs } from '@/core/utils/datetime';
import { logger } from '@/core/utils/logger';

/** notify-kit's Android fields for one notification, minus the channel: icon, colour, style, buttons, ongoing. */
export type AndroidOptions = Omit<NotificationAndroid, 'channelId'>;

/** One channel: notify-kit's channel settings, with the en.json key of its name in place of the name. */
export type ChannelSettings = Omit<AndroidChannel, 'name'> & { nameKey: string };

/** One type of notification. Each type lives in its own file in this folder, beside its function. */
export interface NotificationKind {
  name: string; // saved in the data; names the kind in taps and logs
  channel: ChannelSettings;
  id?: string; // fixed id: each new one replaces the last
  android?: AndroidOptions; // this kind's look, laid over TRAY_TEMPLATE
}

/** What one notification says, and the screen a tap opens. */
export interface NotificationContent {
  title: string;
  body: string;
  opens?: string; // a route name from src/navigation/types.ts
  params?: Record<string, string>; // strings only: they travel inside the notification
  android?: AndroidOptions; // changes for this one notification only
}

/** The tray look every kind starts from: the white status-bar icon, and the time shown. */
export const TRAY_TEMPLATE: AndroidOptions = { smallIcon: 'ic_notification', showTimestamp: true };

/**
 * notify-kit reads a title, a body and a BIGTEXT text as HTML (TextUtils.fromHtml), so `<Ward 3>` would vanish and
 * `&amp;` would show as `&`. Escaped, the text shows as given.
 */
export function asText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Creates the kind's channel, then posts the notification. Logs a failure, never throws. */
export async function showNotification(kind: NotificationKind, content: NotificationContent): Promise<void> {
  const { nameKey, ...channel } = kind.channel;
  const { title, body, opens, params = {} } = content;
  try {
    await notifee.createChannel({ ...channel, name: i18n.t(nameKey) });
    // notify-kit throws on a key that holds undefined, so optional keys are added only when set.
    await notifee.displayNotification({
      ...(kind.id ? { id: kind.id } : {}),
      title: asText(title),
      body: asText(body),
      data: { ...params, kind: kind.name, shownAt: String(nowMs()), ...(opens ? { opens } : {}) },
      android: {
        ...TRAY_TEMPLATE,
        ...(channel.sound ? { sound: channel.sound } : {}),
        ...kind.android,
        ...content.android,
        channelId: channel.id,
      },
    });
  } catch (error) {
    logger.error('[notifications] could not show', kind.name, error);
  }
}

/** Removes one shown notification by its id. Logs a failure, never throws. */
export async function cancelNotification(id: string): Promise<void> {
  try {
    await notifee.cancelNotification(id);
  } catch (error) {
    logger.error('[notifications] could not cancel', id, error);
  }
}

/** What the person tapped. buttonId is 'default' for the notification itself. */
export interface NotificationTap {
  kind: string;
  shownAt: string;
  buttonId: string;
  opens?: string;
  params: Record<string, string>;
}

const RESERVED_KEYS = ['kind', 'shownAt', 'opens', 'button'];
const openedTaps = new Set<string>();

/**
 * Hands each shown notification (and each of its buttons) to onTap once per app run. Ignores a notification this
 * layer did not post.
 */
export function openTapOnce(
  found: Pick<EventDetail, 'notification' | 'pressAction'> | null,
  onTap: (tap: NotificationTap) => void,
): void {
  const data: Record<string, string | number | object> = found?.notification?.data ?? {};
  const { kind, shownAt, opens } = data;
  if (typeof kind !== 'string' || typeof shownAt !== 'string') return;
  const buttonId = found?.pressAction?.id ?? 'default';
  const key = `${kind}:${shownAt}:${buttonId}`;
  if (openedTaps.has(key)) return;
  openedTaps.add(key);
  const params: Record<string, string> = {};
  for (const [name, value] of Object.entries(data)) {
    if (typeof value === 'string' && !RESERVED_KEYS.includes(name)) params[name] = value;
  }
  onTap({ kind, shownAt, buttonId, ...(typeof opens === 'string' ? { opens } : {}), params });
}

/** Opens the tap notify-kit saved (the app brought back, or started by a tap). Logs a failure. */
export async function openSavedTap(onTap: (tap: NotificationTap) => void): Promise<void> {
  try {
    const saved = await notifee.getInitialNotification();
    // A copy read back from the launch intent has no pressAction: an old tap, never opened twice.
    if (!saved?.pressAction) return;
    openTapOnce(saved, onTap);
  } catch (error) {
    logger.error('[notifications] could not read the tapped notification', error);
  }
}

/** Logout: removes every notification the app is showing, as the legacy app does. Logs a failure. */
export async function clearAllNotifications(): Promise<void> {
  try {
    await notifee.cancelDisplayedNotifications();
  } catch (error) {
    logger.error('[notifications] could not clear', error);
  }
}
