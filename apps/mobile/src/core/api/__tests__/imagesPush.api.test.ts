import { ApiError, success } from '@ezazi/api-client';

import { readSyncAuth } from '../syncAuth';
import { syncClient } from '../syncClient';

jest.mock('@/core/config/env', () => ({
  env: { SERVER_URL: 'https://erevamp.intelehealth.org' },
}));
jest.mock('../syncAuth', () => ({ readSyncAuth: jest.fn() }));
jest.mock('../syncClient', () => ({ syncClient: { request: jest.fn() } }));

import { uploadPersonImage } from '../imagesPush.api';

/**
 * This one call goes to OpenMRS, not the middleware, and it is plain JSON.
 */

const IMAGE_URL = 'https://erevamp.intelehealth.org/openmrs/ws/rest/v1/personimage';
const CREDENTIAL = 'Basic dXNlcjpwdw==';

const body = { person: 'person-1', base64EncodedImage: 'aGVsbG8=' };
const request = syncClient.request as jest.Mock;

describe('uploadPersonImage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (readSyncAuth as jest.Mock).mockResolvedValue(
      success({ locationUuid: 'loc-1', authorization: CREDENTIAL }),
    );
  });

  it('posts a plain JSON body to the OpenMRS person-image address', async () => {
    request.mockResolvedValue({ data: {} });

    const result = await uploadPersonImage(body);

    const [config] = request.mock.calls[0] as [
      { method: string; url: string; data: unknown; headers: Record<string, string> },
    ];
    expect(config.method).toBe('POST');
    expect(config.url).toBe(IMAGE_URL);
    expect(config.data).toEqual({ person: 'person-1', base64EncodedImage: 'aGVsbG8=' });
    expect(config.data).not.toBeInstanceOf(FormData);
    expect(config.headers.Authorization).toBe(CREDENTIAL);
    expect(config.headers['Content-Type']).toBe('application/json; charset=UTF-8');
    expect(config.headers.Accept).toBe(false);
    expect(result.ok).toBe(true);
  });

  it('reports a 500 as a server failure', async () => {
    request.mockRejectedValue({ isAxiosError: true, response: { status: 500, data: {} } });

    const result = await uploadPersonImage(body);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('server');
  });

  it('does not call the server when setup never stored a credential', async () => {
    (readSyncAuth as jest.Mock).mockResolvedValue({
      ok: false,
      error: new ApiError('api', 'no setup'),
    });

    await uploadPersonImage(body);

    expect(request).not.toHaveBeenCalled();
  });
});
