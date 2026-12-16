import { success } from '@ezazi/api-client';
import type { ApiResult } from '@ezazi/api-client';
import type { PullData, PullResponse } from '@/core/sync/models/pull/pullDto';
import type * as Push from '@/core/sync/models/push';
import { createRequestMethods } from './responseHandler';
import { readSyncAuth } from './syncAuth';
import { syncClient } from './syncClient';
import { pullDataUrl, pushDataUrl } from './syncUrls';

/** The legacy SyncDAO's network half. Endpoints only: core/sync decides when. */

const http = createRequestMethods(syncClient);

/** The body goes out as built. A reply that refused some rows is still ok: true. */
export async function pushData(request: Push.PushRequest): Promise<ApiResult<Push.PushResponse>> {
  const auth = await readSyncAuth();
  if (!auth.ok) return auth;
  return http.post<Push.PushResponse>(pushDataUrl(), request, {
    headers: {
      Authorization: auth.data.authorization,
      Accept: 'application/json',
      'Content-Type': 'application/json; charset=UTF-8', // the legacy's Gson body type
    },
  });
}

/** One page, without its { status, data } wrapper: savePullData reads the lists off `data`. */
export async function pullData(cursor: string, pageNo: number): Promise<ApiResult<PullData>> {
  const auth = await readSyncAuth();
  if (!auth.ok) return auth;
  const result = await http.get<PullResponse>(pullDataUrl(auth.data.locationUuid, cursor, pageNo), {
    // false stops axios adding its default Accept; the legacy pull sends none.
    headers: { Authorization: auth.data.authorization, Accept: false },
  });
  return result.ok ? success(result.data.data) : result;
}
