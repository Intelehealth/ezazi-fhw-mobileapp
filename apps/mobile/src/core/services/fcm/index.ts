import { useEffect } from 'react';

import { PATIENTS_SHIFTED_KIND, SERVER_MESSAGE_KIND, type NotificationTap } from '@/core/services/notifications';
import { logger } from '@/core/utils/logger';
import { onAppForeground } from '@/core/utils/permissions';

import {
  getFcmInitialTap,
  onFcmMessage,
  onFcmTapOpenedApp,
  onFcmTokenRefresh,
  setFcmBackgroundHandler,
  type RemoteMessage,
} from './fcmNative';
import { handleRemoteMessage } from './handleMessage';
import { uploadDeviceToken } from './tokenUpload';

export { handleFcmTap } from './handleMessage';

/** index.js, at boot: Firebase's one background push handler (headless, 60 s limit), before the app mounts. */
export function registerBackgroundHandler(): void {
  setFcmBackgroundHandler((message) => handleRemoteMessage(message, { appOpen: false }));
}

/** A tap on a push Android showed itself, as a NotificationTap: it opens Home (a shift push also syncs). */
function tapFrom(message: RemoteMessage): NotificationTap {
  const kind = message.data?.actionType === 'SHIFT_CHANGE' ? PATIENTS_SHIFTED_KIND : SERVER_MESSAGE_KIND;
  return { kind, shownAt: String(message.sentTime ?? 0), buttonId: 'default', opens: 'Home', params: {} };
}

/**
 * App.tsx, while enabled (logged in, database ready): uploads this device's token now, on a new token and on
 * every return to the app; handles pushes that arrive with the app open; hands taps on pushes Android showed
 * itself to onTap. Disabled (logout): stops listening.
 */
export function useFcm(enabled: boolean, onTap: (tap: NotificationTap) => void): void {
  useEffect(() => {
    if (!enabled) return undefined;
    void uploadDeviceToken();
    const stopRefresh = onFcmTokenRefresh(() => void uploadDeviceToken());
    const stopForeground = onAppForeground(() => void uploadDeviceToken());
    const stopMessages = onFcmMessage((message) => void handleRemoteMessage(message, { appOpen: true }));
    void getFcmInitialTap()
      .then((message) => {
        if (message) onTap(tapFrom(message));
      })
      .catch((error: unknown) => logger.info('[fcm] could not read the tapped push', error));
    const stopTaps = onFcmTapOpenedApp((message) => onTap(tapFrom(message)));
    return () => {
      stopRefresh();
      stopForeground();
      stopMessages();
      stopTaps();
    };
  }, [enabled, onTap]);
}
