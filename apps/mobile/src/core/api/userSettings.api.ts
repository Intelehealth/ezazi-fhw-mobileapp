import { env } from '@/core/config/env';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { createAppApiClient } from './createAppApiClient';
import { logApiError } from './errors/logApiError';
import { createRequestMethods } from './responseHandler';

/** The legacy's path (klivekit FirebaseUtils.saveToken): this device's push token for the nurse. */
const USER_SETTINGS_PATH = '/api/mindmap/user_settings';

// The :3004 server, with the access token, off the overlay (it runs in the background). No onUnauthorized
// on purpose: a refused token must not end the session; the upload runs again on the next return to the app.
const userSettingsClient = createAppApiClient(
  'userSettings',
  { baseURL: env.SOCKET_URL, timeout: 7_000, getAuthToken: () => secureStorage.get('accessToken') },
  { showProgress: false },
);
const http = createRequestMethods(userSettingsClient);

/**
 * Saves this device's push token for the nurse, as the legacy does: PUT {SOCKET_URL}/api/mindmap/user_settings
 * with { user_uuid, data: { device_reg_token }, locale }. Sends nothing when either id is empty. A failure is
 * only logged (logApiError, info level: it must not pop LogBox on every offline resume), as in the legacy.
 */
export async function saveDeviceToken(userUuid: string, token: string, locale: string): Promise<void> {
  if (!userUuid || !token) return;
  const result = await http.put(USER_SETTINGS_PATH, { user_uuid: userUuid, data: { device_reg_token: token }, locale });
  if (!result.ok) logApiError('userSettings: save the device token', result.error);
}
