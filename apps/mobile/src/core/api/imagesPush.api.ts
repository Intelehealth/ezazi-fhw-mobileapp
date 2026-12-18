import type { ApiResult } from '@ezazi/api-client';
import { env } from '@/core/config/env';
import { createRequestMethods } from './responseHandler';
import { readSyncAuth } from './syncAuth';
import { syncClient } from './syncClient';

/** The whole body: the legacy's PatientProfile.java, two fields. */
export interface PersonImageRequest {
  person: string;
  base64EncodedImage: string;
}

const PERSON_IMAGE_URL = `${env.SERVER_URL}/openmrs/ws/rest/v1/personimage`;
const http = createRequestMethods(syncClient);

/** The legacy's PERSON_PROFILE_PIC_UPLOAD. The reply body is not read. */
export async function uploadPersonImage(body: PersonImageRequest): Promise<ApiResult<unknown>> {
  const auth = await readSyncAuth();
  if (!auth.ok) return auth;
  return http.post<unknown>(PERSON_IMAGE_URL, body, {
    headers: {
      Authorization: auth.data.authorization,
      'Content-Type': 'application/json; charset=UTF-8', // the legacy's Gson body type
      Accept: false, // stops axios's default Accept; the legacy sends none
    },
  });
}
