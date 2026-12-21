import { useEffect, useState } from 'react';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { logger } from '@/core/utils/logger';

/**
 * The logged-in nurse's OpenMRS user uuid, the legacy's creatorID
 * (LoginActivity.java:388). From the keystore, the one source for it
 * (ARCHITECTURE_RULES §6) — written at login, cleared at logout, so it can never
 * hold the last nurse's the way `tbl_user_credentials` could.
 *
 * `undefined` while it is being read, `null` once read and there is none. A screen
 * holds its controls back on `undefined` rather than draw them in the wrong state.
 */
export function useLoggedInUserUuid(): string | null | undefined {
  const [userUuid, setUserUuid] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    readWriterIdentity()
      .then((writer) => {
        if (live) setUserUuid(writer?.creatorUuid ?? null);
      })
      .catch((error: unknown) => {
        // The error only. No uuid means only the provider uuid can unlock.
        logger.error('[LoggedInUser] Read failed', error);
        if (live) setUserUuid(null);
      });
    return () => {
      live = false;
    };
  }, []);

  return userUuid;
}
