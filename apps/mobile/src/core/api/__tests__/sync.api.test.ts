import { ApiError, success } from '@ezazi/api-client';

import { readSyncAuth } from '../syncAuth';
import { syncClient } from '../syncClient';

jest.mock('@/core/config/env', () => ({
  env: { SERVER_URL: 'https://erevamp.intelehealth.org' },
}));
jest.mock('../syncAuth', () => ({ readSyncAuth: jest.fn() }));
jest.mock('../syncClient', () => ({ syncClient: { request: jest.fn() } }));

import { pullData, pushData } from '../sync.api';

/**
 * The URL, the method and the credential can't be seen working until a device
 * run, so they are pinned here.
 */

const PUSH_URL = 'https://erevamp.intelehealth.org/EMR-Middleware/webapi/push/pushdata';
const CREDENTIAL = 'Basic dXNlcjpwdw==';

const body = { patients: [], persons: [], visits: [], encounters: [] };
const request = syncClient.request as jest.Mock;

describe('pushData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (readSyncAuth as jest.Mock).mockResolvedValue(
      success({ locationUuid: 'loc-1', authorization: CREDENTIAL }),
    );
  });

  it('posts the body as built, to the push address, with the stored credential', async () => {
    const reply = { status: 'OK', data: { patientlist: [] } };
    request.mockResolvedValue({ data: reply });

    const result = await pushData(body);

    expect(request).toHaveBeenCalledTimes(1);
    const [config] = request.mock.calls[0] as [
      { method: string; url: string; data: unknown; headers: Record<string, string> },
    ];
    expect(config.method).toBe('POST');
    expect(config.url).toBe(PUSH_URL);
    expect(config.data).toBe(body);
    expect(config.headers.Authorization).toBe(CREDENTIAL);
    expect(config.headers.Accept).toBe('application/json');
    expect(config.headers['Content-Type']).toBe('application/json; charset=UTF-8');
    expect(result).toEqual({ ok: true, data: reply });
  });

  it('reports a 401 as unauthorized rather than throwing', async () => {
    request.mockRejectedValue({ isAxiosError: true, response: { status: 401, data: {} } });

    const result = await pushData(body);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('unauthorized');
  });

  it('reports a dead connection as a network failure', async () => {
    request.mockRejectedValue({ isAxiosError: true, message: 'Network Error' });

    const result = await pushData(body);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('network');
  });

  it('does not call the server when setup never stored a credential', async () => {
    const failed = { ok: false as const, error: new ApiError('api', 'no setup') };
    (readSyncAuth as jest.Mock).mockResolvedValue(failed);

    const result = await pushData(body);

    expect(request).not.toHaveBeenCalled();
    expect(result).toBe(failed);
  });
});

describe('pullData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (readSyncAuth as jest.Mock).mockResolvedValue(
      success({ locationUuid: 'loc-1', authorization: CREDENTIAL }),
    );
  });

  it('asks the pull address for the cursor and the page it was given', async () => {
    request.mockResolvedValue({ data: { status: 'OK', data: {} } });

    await pullData('2026-12-02 16:44:49', 2);

    const [config] = request.mock.calls[0] as [
      { method: string; url: string; headers: Record<string, string> },
    ];
    expect(config.method).toBe('GET');
    expect(config.url).toBe(
      'https://erevamp.intelehealth.org/EMR-Middleware/webapi/pull/pulldata/loc-1/2026-12-02%2016:44:49/2/1000',
    );
    expect(config.headers.Authorization).toBe(CREDENTIAL);
    expect(config.headers.Accept).toBe(false);
  });

  it('hands back the inner page, never the envelope', async () => {
    // savePullData reads the nine lists straight off this object.
    const page = { pullexecutedtime: '2026-12-02 16:44:49', patientlist: [] };
    request.mockResolvedValue({ data: { status: 'OK', data: page } });

    const result = await pullData('2026-12-02 16:44:49', 2);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toBe(page);
  });

  it('reports a 401 as unauthorized rather than throwing', async () => {
    request.mockRejectedValue({ isAxiosError: true, response: { status: 401, data: {} } });

    const result = await pullData('2026-12-02 16:44:49', 2);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('unauthorized');
  });

  it('reports a dead connection as a network failure', async () => {
    request.mockRejectedValue({ isAxiosError: true, message: 'Network Error' });

    const result = await pullData('2026-12-02 16:44:49', 2);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('network');
  });

  it('does not call the server when setup never stored a credential', async () => {
    (readSyncAuth as jest.Mock).mockResolvedValue({
      ok: false,
      error: new ApiError('api', 'no setup'),
    });

    await pullData('2026-12-02 16:44:49', 2);

    expect(request).not.toHaveBeenCalled();
  });
});
