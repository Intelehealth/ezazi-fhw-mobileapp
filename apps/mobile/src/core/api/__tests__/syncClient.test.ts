import { createAppApiClient } from '../createAppApiClient';

jest.mock('@/core/config/env', () => ({
  env: { SERVER_URL: 'https://erevamp.intelehealth.org' },
}));
jest.mock('../createAppApiClient', () => ({
  createAppApiClient: jest.fn(() => ({ defaults: {} })),
}));

import { syncClient } from '../syncClient';

/**
 * A 401 handler on this client could end the user's session on a background
 * sync failure, and a token provider would swap the Basic credential for a
 * bearer token. Neither may ever be wired in here.
 */

describe('syncClient', () => {
  it('is built once, on the clinical server, with no overlay', () => {
    expect(createAppApiClient).toHaveBeenCalledTimes(1);
    expect(createAppApiClient).toHaveBeenCalledWith(
      'sync',
      { baseURL: 'https://erevamp.intelehealth.org', timeout: 60000 },
      { showProgress: false },
    );
  });

  it('carries no token provider and no unauthorized handler', () => {
    const [, options] = (createAppApiClient as jest.Mock).mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];

    expect(options.getAuthToken).toBeUndefined();
    expect(options.onUnauthorized).toBeUndefined();
  });

  it('sends no cookies and keeps none, as the legacy client', () => {
    expect(syncClient.defaults.withCredentials).toBe(false);
  });
});
