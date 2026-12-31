import type { RemoteMessage } from './fcmNative';

/** What one push asks for. */
export type PushAction =
  | { type: 'drop'; why: string }
  | { type: 'notYet'; actionType: string }
  | { type: 'patientsShifted' }
  | { type: 'offlineLoginCode' }
  | { type: 'serverMessage'; title: string; body: string };

/**
 * Sorts one push as the legacy MyFirebaseMessagingService does (pure). Empty data: dropped. An actionType:
 * SHIFT_CHANGE, or VIDEO_CALL / TEXT_CHAT (they wait for their screens), any other is dropped. No actionType:
 * the notification block's body, where INVALIDATE_OFFLINE_LOGIN is a code and anything else a message.
 */
export function readMessage({ data, notification }: Pick<RemoteMessage, 'data' | 'notification'>): PushAction {
  if (!data || Object.keys(data).length === 0) return { type: 'drop', why: 'no data' };
  const { actionType } = data;
  if (actionType === 'SHIFT_CHANGE') return { type: 'patientsShifted' };
  if (actionType === 'VIDEO_CALL' || actionType === 'TEXT_CHAT') return { type: 'notYet', actionType };
  if (actionType !== undefined) return { type: 'drop', why: 'unknown actionType' };
  const body = notification?.body;
  if (!body) return { type: 'drop', why: 'no notification body' };
  if (body === 'INVALIDATE_OFFLINE_LOGIN') return { type: 'offlineLoginCode' };
  return { type: 'serverMessage', title: notification?.title ?? '', body };
}
