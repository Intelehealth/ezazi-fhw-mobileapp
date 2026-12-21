import { ApiError, failure, success } from '@ezazi/api-client';
import type { ApiResult } from '@ezazi/api-client';
import { secureStorage } from '@/core/services/storage/secure-storage';

export interface SyncAuth {
  locationUuid: string;
  /** Already starts with `Basic ` (auth.store.ts login). Send it as it is. */
  authorization: string;
}

/** Both are setup keys, so they survive logout. Missing means Setup never finished. */
export async function readSyncAuth(): Promise<ApiResult<SyncAuth>> {
  const [locationUuid, authorization] = await Promise.all([
    secureStorage.get('locationUuid'),
    secureStorage.get('basicCredential'),
  ]);
  if (!locationUuid || !authorization) {
    return failure(
      new ApiError('api', 'Setup has not stored a location and a credential', {
        code: 'SETUP_INCOMPLETE',
      }),
    );
  }
  return success({ locationUuid, authorization });
}
