import { ApiError, success } from '@ezazi/api-client';
import type { ApiErrorKind, ApiResult } from '@ezazi/api-client';

import { withRetry } from '../retry';

/**
 * The kinds decide how many calls go out; the delays decide when. A missing
 * wait is invisible in a passing suite unless the clock itself is asserted on.
 */

const fails = (kind: ApiErrorKind): ApiResult<string> => ({
  ok: false,
  error: new ApiError(kind, kind),
});

const queue = (...results: ApiResult<string>[]) => {
  const call = jest.fn<Promise<ApiResult<string>>, []>();
  for (const result of results) call.mockResolvedValueOnce(result);
  return call;
};

describe('withRetry', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('calls once when the first try works', async () => {
    const call = queue(success('page'));

    const result = await withRetry(call);

    expect(call).toHaveBeenCalledTimes(1);
    expect(result).toEqual(success('page'));
  });

  it('tries again after a dead connection and keeps the success', async () => {
    const call = queue(fails('network'), success('page'));

    const promise = withRetry(call);
    await jest.runAllTimersAsync();

    expect(call).toHaveBeenCalledTimes(2);
    expect(await promise).toEqual(success('page'));
  });

  it('gives up after three tries and hands back the last failure as it is', async () => {
    const last = fails('network');
    const call = queue(fails('network'), fails('network'), last);

    const promise = withRetry(call);
    await jest.runAllTimersAsync();

    expect(call).toHaveBeenCalledTimes(3);
    expect(await promise).toBe(last);
  });

  it('retries a timeout', async () => {
    const call = queue(fails('timeout'), success('page'));

    const promise = withRetry(call);
    await jest.runAllTimersAsync();

    expect(call).toHaveBeenCalledTimes(2);
    expect(await promise).toEqual(success('page'));
  });

  it('retries a 5xx', async () => {
    const call = queue(fails('server'), success('page'));

    const promise = withRetry(call);
    await jest.runAllTimersAsync();

    expect(call).toHaveBeenCalledTimes(2);
    expect(await promise).toEqual(success('page'));
  });

  it('never retries a 401', async () => {
    const refused = fails('unauthorized');
    const call = queue(refused);

    const result = await withRetry(call);

    expect(call).toHaveBeenCalledTimes(1);
    expect(result).toBe(refused);
  });

  it('never retries a refusal from the server', async () => {
    const refused = fails('api');
    const call = queue(refused);

    const result = await withRetry(call);

    expect(call).toHaveBeenCalledTimes(1);
    expect(result).toBe(refused);
  });

  it('honours one attempt', async () => {
    const refused = fails('network');
    const call = queue(refused);

    const result = await withRetry(call, 1);

    expect(call).toHaveBeenCalledTimes(1);
    expect(result).toBe(refused);
  });

  it('stays at 1 until 2,000 ms have passed', async () => {
    const call = queue(fails('network'), success('page'));

    const promise = withRetry(call);
    await jest.advanceTimersByTimeAsync(1_999);
    expect(call).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(1);
    expect(call).toHaveBeenCalledTimes(2);

    await promise;
  });

  it('waits 4,000 ms more before the third try', async () => {
    const call = queue(fails('network'), fails('network'), success('page'));

    const promise = withRetry(call);
    await jest.advanceTimersByTimeAsync(2_000);
    expect(call).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(3_999);
    expect(call).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(1);
    expect(call).toHaveBeenCalledTimes(3);

    await promise;
  });

  it('leaves no timer pending after a success', async () => {
    const call = queue(success('page'));

    await withRetry(call);

    expect(jest.getTimerCount()).toBe(0);
  });

  it('leaves no timer pending after a 401', async () => {
    const call = queue(fails('unauthorized'));

    await withRetry(call);

    expect(jest.getTimerCount()).toBe(0);
  });

  it('leaves no timer pending after the last failed attempt', async () => {
    const call = queue(fails('network'), fails('network'), fails('network'));

    const promise = withRetry(call);
    // 2,000 + 4,000. runAllTimersAsync would also run a wait that should not be there.
    await jest.advanceTimersByTimeAsync(6_000);

    expect(jest.getTimerCount()).toBe(0);
    await promise;
  });
});
