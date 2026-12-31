import { saveDeviceToken } from '@/core/api/userSettings.api';
import { i18n } from '@/core/i18n';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { logger } from '@/core/utils/logger';

import { getFcmToken } from './fcmNative';

/**
 * Saves this device's FCM token for the logged-in nurse (the legacy's FirebaseUtils.saveToken). Without a
 * session it sends nothing and does not ask Firebase. The nurse is the USER uuid (creatorUuid), never the
 * provider uuid. Never throws: a failure is logged.
 */
export async function uploadDeviceToken(): Promise<void> {
  try {
    const [accessToken, identity] = await Promise.all([secureStorage.get('accessToken'), readWriterIdentity()]);
    if (!accessToken || !identity) return;
    await saveDeviceToken(identity.creatorUuid, await getFcmToken(), i18n.language);
  } catch (error) {
    // info, not error: Firebase cannot give a token offline, and LogBox would pop on every offline resume.
    logger.info('[fcm] could not upload the device token', error);
  }
}
