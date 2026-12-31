import notifee from 'react-native-notify-kit';

/**
 * The app's one notify-kit background listener (notify-kit keeps only one: a second registration
 * replaces the first). index.js calls this at boot, before the app mounts. It does nothing: taps are
 * read once the app is open (useNotifications), and no alarm runs through notify-kit.
 */
export function registerNotificationEvents(): void {
  notifee.onBackgroundEvent(async () => {});
}
