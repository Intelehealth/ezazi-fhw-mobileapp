import { AppState } from 'react-native';
import { isExactAlarmAllowed, openExactAlarmSettings } from '@/core/services/notifications';
import { logger } from '@/core/utils/logger';
import { MONITOR_SETTINGS_OPEN_TIMEOUT_MS } from './constants';

// The exact-alarm check is the notifications module's (the only code that may use notify-kit).
// Re-exported so the splash screen keeps importing it from here.
export { isExactAlarmAllowed };

/** Resolves when the app is back in front after leaving it, or at once if it never left within the timeout. */
function waitForReturnToApp(): { done: Promise<void>; cancel: () => void } {
  let leftApp = false;
  let cancel = () => {};
  const done = new Promise<void>((resolve) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') leftApp = true;
      else if (leftApp) finish();
    });
    // The settings page never opened: go on rather than wait forever.
    const timer = setTimeout(() => {
      if (!leftApp) finish();
    }, MONITOR_SETTINGS_OPEN_TIMEOUT_MS);
    function finish() {
      subscription.remove();
      clearTimeout(timer);
      resolve();
    }
    cancel = finish;
  });
  return { done, cancel };
}

/**
 * Splash, after the runtime permissions: when exact alarms are off, opens eZAZI's "Alarms & reminders" page
 * and resolves once the user is back in the app. Never blocks the app: a refusal or an error just goes on,
 * and the next app start asks again.
 */
export async function askForExactAlarms(): Promise<void> {
  try {
    if (await isExactAlarmAllowed()) return;
    const returnToApp = waitForReturnToApp();
    try {
      await openExactAlarmSettings();
    } catch (error) {
      returnToApp.cancel();
      throw error;
    }
    await returnToApp.done;
  } catch (error) {
    logger.error('[monitor] exact-alarm request failed', error);
  }
}

