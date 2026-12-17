import { useState } from 'react';
import { getDb } from '@/core/db';
import { userCredentialsRepo } from '@/core/db/repositories';
import { useAuthStore } from '@/core/session/auth.store';
import { logger } from '@/core/utils/logger';

/**
 * The logged-in nurse's OpenMRS user uuid (`creator_uuid_cred`), the legacy's
 * creatorID (LoginActivity.java:388), or null. Only from her own row: until login's
 * row is moved in, the table can still hold the last nurse's. Read once per screen.
 */
export function useLoggedInUserUuid(): string | null {
  const providerUuid = useAuthStore((s) => s.userUuid);
  const [userUuid] = useState(() => readLoggedInUserUuid(providerUuid));
  return userUuid;
}

function readLoggedInUserUuid(providerUuid: string | null): string | null {
  if (providerUuid === null || providerUuid === '') return null;
  try {
    const row = userCredentialsRepo.findCurrentUser(getDb());
    const mine = row?.provider_uuid_cred.toLowerCase() === providerUuid.toLowerCase();
    const uuid = mine ? row.creator_uuid_cred : '';
    return uuid === '' ? null : uuid;
  } catch (error: unknown) {
    // The error only. No uuid means only the provider uuid can unlock.
    logger.error('[LoggedInUser] Read failed', error);
    return null;
  }
}
