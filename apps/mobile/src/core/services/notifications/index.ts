import { useEffect, useRef } from 'react';
import notifee, { EventType } from 'react-native-notify-kit';

import { onAppForeground } from '@/core/utils/permissions';

import { clearAllNotifications, openSavedTap, openTapOnce, type NotificationTap } from './notifications';

// Public: the hook, the tap type, one function per notification type, the three exact-alarm helpers,
// registerNotificationEvents and the two kind names. The engine stays private.
export type { NotificationTap } from './notifications';
export { showNewCardAlert } from './newCardAlert';
export { clearLowBattery, showLowBattery } from './lowBattery';
export { cancelOldScheduledAlarms, isExactAlarmAllowed, openExactAlarmSettings } from './alarmSettings';
export { registerNotificationEvents } from './events';
export { SERVER_MESSAGE_KIND, showServerMessage } from './serverMessage';
export { PATIENTS_SHIFTED_KIND, showPatientsShifted } from './patientsShifted';

/**
 * App.tsx: while enabled (logged in, database ready), hands each tapped notification to onTap once.
 * When enabled goes from true to false (logout), clears every notification the app is showing.
 */
export function useNotifications(enabled: boolean, onTap: (tap: NotificationTap) => void): void {
  // Only logout clears, as in useBatteryGuard: an unmount alone (swiped from Recents) keeps them.
  const enabledRef = useRef(enabled);
  useEffect(() => {
    if (enabledRef.current && !enabled) void clearAllNotifications();
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    void openSavedTap(onTap);
    const stopEvents = notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS || type === EventType.ACTION_PRESS) openTapOnce(detail, onTap);
    });
    const stopForeground = onAppForeground(() => void openSavedTap(onTap));
    return () => {
      stopEvents();
      stopForeground();
    };
  }, [enabled, onTap]);
}
