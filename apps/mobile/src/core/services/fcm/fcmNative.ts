import {
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';

// The only file that imports Firebase messaging: everything else, and every test, uses these wrappers.
export type { RemoteMessage };

/** This device's FCM token. */
export function getFcmToken(): Promise<string> {
  return getToken(getMessaging());
}

/** Calls listener when Firebase gives this device a new token (foreground only). Returns the unsubscribe. */
export function onFcmTokenRefresh(listener: (token: string) => void): () => void {
  return onTokenRefresh(getMessaging(), listener);
}

/** Calls listener for each push that arrives while the app is open. Returns the unsubscribe. */
export function onFcmMessage(listener: (message: RemoteMessage) => void): () => void {
  return onMessage(getMessaging(), listener);
}

/** The one handler for pushes that arrive in the background or with the app closed (index.js, N7). */
export function setFcmBackgroundHandler(handler: (message: RemoteMessage) => Promise<void>): void {
  setBackgroundMessageHandler(getMessaging(), handler);
}

/** The push Android showed itself whose tap started the app, or null. */
export function getFcmInitialTap(): Promise<RemoteMessage | null> {
  return getInitialNotification(getMessaging());
}

/** Calls listener when a push Android showed itself is tapped while the app runs in the background. */
export function onFcmTapOpenedApp(listener: (message: RemoteMessage) => void): () => void {
  return onNotificationOpenedApp(getMessaging(), listener);
}
