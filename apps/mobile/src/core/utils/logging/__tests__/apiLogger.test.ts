import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';

import { logger } from '@/core/utils/logger';

import { BODY_LIMIT, logApiTraffic } from '../apiLogger';

jest.mock('@/core/config/env', () => ({ env: { APP_ENV: 'development' } }));
jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn() } }));

const CREDENTIAL = 'Basic bnVyc2U6c2VjcmV0';
const URL = '/push/pushdata';

type OnRequest = (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig;
type OnResponse = (response: unknown) => unknown;
type OnError = (error: unknown) => Promise<unknown>;

/** A stand-in instance that hands back the interceptors the logger registers. */
function attach(): { onRequest: OnRequest; onResponse: OnResponse; onError: OnError } {
  const request = jest.fn();
  const response = jest.fn();
  const instance = {
    interceptors: { request: { use: request }, response: { use: response } },
  } as unknown as AxiosInstance;

  logApiTraffic(instance, 'sync');

  const [onRequest] = request.mock.calls[0] as [OnRequest];
  const [onResponse, onError] = response.mock.calls[0] as [OnResponse, OnError];
  return { onRequest, onResponse, onError };
}

function config(data?: unknown): InternalAxiosRequestConfig {
  return {
    method: 'post',
    url: URL,
    data,
    headers: { Authorization: CREDENTIAL },
  } as unknown as InternalAxiosRequestConfig;
}

const lines = (): unknown[][] => (logger.debug as jest.Mock).mock.calls as unknown[][];

describe('logApiTraffic', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('logs the request body and the auth kind, never the credential', () => {
    const { onRequest } = attach();

    onRequest(config({ persons: [{ uuid: 'p1' }] }));

    expect(lines()).toContainEqual(['[sync] → body', '{"persons":[{"uuid":"p1"}]}']);
    expect(lines()).toContainEqual([`[sync] → POST ${URL}`, { auth: 'basic' }]);
    expect(JSON.stringify(lines())).not.toContain(CREDENTIAL.split(' ')[1]);
  });

  it('logs the reply body', () => {
    const { onRequest, onResponse } = attach();
    const sent = onRequest(config());

    onResponse({ status: 200, config: sent, headers: {}, data: { status: 'OK' } });

    expect(lines()).toContainEqual(['[sync] ← body', '{"status":"OK"}']);
  });

  it("logs the server's reason on a failed call", async () => {
    const { onRequest, onError } = attach();
    const sent = onRequest(config());
    const failure = { config: sent, response: { status: 422, data: { message: 'bad birthdate' } } };

    await expect(onError(failure)).rejects.toBe(failure);

    expect(lines()).toContainEqual(['[sync] ✕ body', '{"message":"bad birthdate"}']);
  });

  it('cuts a long body and says how much was left out', () => {
    const { onRequest } = attach();

    onRequest(config('x'.repeat(BODY_LIMIT + 10)));

    const [, text] = lines().find(([label]) => label === '[sync] → body') as [string, string];
    expect(text).toBe(`${'x'.repeat(BODY_LIMIT)}… (+10 more chars)`);
  });

  it('prints no body line when there is no body', () => {
    const { onRequest } = attach();

    onRequest(config());

    expect(lines().some(([label]) => label === '[sync] → body')).toBe(false);
  });
});
