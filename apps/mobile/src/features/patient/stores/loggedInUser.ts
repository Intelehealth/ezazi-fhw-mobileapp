import { useState } from 'react';
import { getDb } from '@/core/db';
import { userCredentialsRepo } from '@/core/db/repositories';
import { logger } from '@/core/utils/logger';

/**
 * The logged-in nurse's OpenMRS user uuid (`tbl_user_credentials.creator_uuid_cred`),
 * or null. This is the legacy's creatorID (LoginActivity.java:388), the uuid the
 * server writes as a patient's `creatoruuid`. The auth store holds the provider
 * uuid instead, a different value. Read once: the user cannot change while a
 * screen is up. It sits in stores/ because a screen may not import core/db.
 */
export function useLoggedInUserUuid(): string | null {
  const [userUuid] = useState(readLoggedInUserUuid);
  return userUuid;
}

function readLoggedInUserUuid(): string | null {
  try {
    const uuid = userCredentialsRepo.findCurrentUser(getDb())?.creator_uuid_cred ?? '';
    return uuid === '' ? null : uuid;
  } catch (error: unknown) {
    // The error only. No uuid means only the provider uuid can unlock.
    logger.error('[LoggedInUser] Read failed', error);
    return null;
  }
}
