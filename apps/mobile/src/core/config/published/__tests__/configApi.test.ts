jest.unmock('@/core/config/published/runtime/configApi');

import { MAX_RESPONSE_BYTES, parseResponseText, unwrapEnvelope } from '../runtime/configApi';

const document = { schemaVersion: 1, configVersion: 2 };

describe('unwrapEnvelope', () => {
  it('takes the document out of the HLD envelope', () => {
    expect(unwrapEnvelope({ success: true, data: document, meta: {} })).toEqual({ ok: true, data: document });
  });

  it('accepts a bare document', () => {
    expect(unwrapEnvelope(document)).toEqual({ ok: true, data: document });
  });

  it('turns an error envelope with no data key into a failure too', () => {
    const result = unwrapEnvelope({ success: false, error: { code: 'CFG_001', message: 'not published' } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toBe('not published');
  });

  it('passes success: true with data null on (the resolver rejects it as not an object)', () => {
    expect(unwrapEnvelope({ success: true, data: null })).toEqual({ ok: true, data: null });
  });

  it('turns success: false into a failure with the server message', () => {
    const result = unwrapEnvelope({ success: false, data: null, error: { code: 'CFG_001', message: 'not published' } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toBe('not published');
  });
});

describe('parseResponseText', () => {
  it('parses JSON text, then unwraps it', () => {
    expect(parseResponseText(JSON.stringify({ success: true, data: document }))).toEqual({ ok: true, data: document });
  });

  it('refuses text over MAX_RESPONSE_BYTES before parsing it', () => {
    const result = parseResponseText(`"${'x'.repeat(MAX_RESPONSE_BYTES)}"`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toMatch(/over 1048576/);
  });

  it('counts UTF-8 bytes, not characters (Devanagari is 3 bytes each)', () => {
    const third = Math.floor(MAX_RESPONSE_BYTES / 3) + 1;
    expect(parseResponseText(`"${'स'.repeat(third)}"`).ok).toBe(false);
  });

  it('reports text that is not JSON', () => {
    const result = parseResponseText('<html>maintenance</html>');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toBe('Config response is not JSON');
  });
});

describe('fetchPublishedConfig', () => {
  const load = (env: Record<string, string>, get: jest.Mock) => {
    jest.resetModules();
    jest.doMock('@/core/config/env', () => ({ env }));
    jest.doMock('@/core/api/responseHandler', () => ({ createRequestMethods: () => ({ get }) }));
    return jest.requireActual<typeof import('../runtime/configApi')>('../runtime/configApi').fetchPublishedConfig;
  };

  it('asks for the text of getPublishedConfig, then size-checks, parses and unwraps it', async () => {
    const get = jest.fn().mockResolvedValue({ ok: true, data: JSON.stringify({ success: true, data: document }) });
    const result = await load({ APP_ENV: 'development', CONFIG_URL: 'http://localhost:3004' }, get)();
    expect(result).toEqual({ ok: true, data: document });
    expect(get).toHaveBeenCalledWith('/api/config/getPublishedConfig', expect.objectContaining({ responseType: 'text' }));
    const { transformResponse } = get.mock.calls[0][1] as { transformResponse: (raw: unknown) => unknown };
    expect(transformResponse('{"a":1}')).toBe('{"a":1}');
  });

  it('passes a request failure through unchanged', async () => {
    const failed = { ok: false, error: new Error('Network Error') };
    const get = jest.fn().mockResolvedValue(failed);
    expect(await load({ APP_ENV: 'development', CONFIG_URL: 'http://localhost:3004' }, get)()).toBe(failed);
  });

  it('accepts an https address in any letter case in production', async () => {
    const get = jest.fn().mockResolvedValue({ ok: true, data: JSON.stringify(document) });
    const result = await load({ APP_ENV: 'production', CONFIG_URL: 'HTTPS://config.example.test' }, get)();
    expect(result).toEqual({ ok: true, data: document });
  });

  it('never calls a plain http address in production', async () => {
    const get = jest.fn();
    const result = await load({ APP_ENV: 'production', CONFIG_URL: 'http://config.example.test' }, get)();
    expect(result.ok).toBe(false);
    expect(get).not.toHaveBeenCalled();
  });
});
