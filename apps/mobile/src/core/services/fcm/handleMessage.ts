import { ensureSchema } from '@/core/db/init';
import {
  PATIENTS_SHIFTED_KIND,
  showPatientsShifted,
  showServerMessage,
  type NotificationTap,
} from '@/core/services/notifications';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { syncForeground } from '@/core/sync/syncUtils';
import { logger } from '@/core/utils/logger';

import type { RemoteMessage } from './fcmNative';
import { readMessage } from './readMessage';
import { readShiftChange } from './shiftChange';

/**
 * One push, as the legacy MyFirebaseMessagingService handles it. appOpen: it arrived with the app open
 * (onMessage); false: in the background or closed (the headless handler, 60 s). Android already showed a push
 * that carries a notification block when the app was not open, so it is never posted twice. Never throws.
 */
export async function handleRemoteMessage(message: RemoteMessage, { appOpen }: { appOpen: boolean }): Promise<void> {
  try {
    const action = readMessage(message);
    if (action.type === 'drop' || action.type === 'notYet') {
      logger.info('[fcm] push not shown', action);
      return;
    }
    const [accessToken, identity] = await Promise.all([secureStorage.get('accessToken'), readWriterIdentity()]);
    if (!accessToken || !identity) return; // logged out: dropped, as the legacy does
    const showHere = appOpen || !message.notification;
    if (action.type === 'offlineLoginCode') {
      logger.info('[fcm] INVALIDATE_OFFLINE_LOGIN ignored: this app has no offline login');
      return;
    }
    if (action.type === 'serverMessage') {
      if (showHere) await showServerMessage(action.title, action.body);
      return;
    }
    const shift = readShiftChange(message.data);
    if (shift.toHwUserUuid !== identity.creatorUuid) return; // shifted to another nurse
    if (showHere) await showPatientsShifted(shift.assignorNurse, shift.patients.length);
    // Posted first: the 60 s background limit may cut the sync, never the notification.
    await ensureSchema();
    if (!(await secureStorage.get('accessToken'))) return; // logged out while the database was prepared
    await syncForeground();
  } catch (error) {
    logger.error('[fcm] could not handle a push', error);
  }
}

/** Every notification tap (App.tsx): a patients-shifted one, ours or Android's, also runs the full sync. */
export function handleFcmTap(tap: NotificationTap): void {
  if (tap.kind === PATIENTS_SHIFTED_KIND) void syncForeground();
}
