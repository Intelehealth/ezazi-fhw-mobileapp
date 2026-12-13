import { createApiClient } from '@ezazi/api-client';

import { logApiTraffic } from '@/core/utils/logging/apiLogger';

import { trackApiActivity } from '../trackApiActivity';

const mockInstance = { request: jest.fn() };

jest.mock('@ezazi/api-client', () => ({ createApiClient: jest.fn(() => mockInstance) }));
jest.mock('../trackApiActivity', () => ({ trackApiActivity: jest.fn() }));
jest.mock('@/core/utils/logging/apiLogger', () => ({ logApiTraffic: jest.fn() }));

import { createAppApiClient } from '../createAppApiClient';

/**
 * The default must stay the spinner: every client built before the sync one
 * relies on it, and an opt-out that leaked would make the app look frozen.
 */

describe('createAppApiClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (createApiClient as jest.Mock).mockReturnValue(mockInstance);
  });

  it('counts and logs by default', () => {
    createAppApiClient('auth', { baseURL: 'https://example.org' });

    expect(trackApiActivity).toHaveBeenCalledWith(mockInstance);
    expect(logApiTraffic).toHaveBeenCalledWith(mockInstance, 'auth');
  });

  it('skips the overlay but still logs when progress is turned off', () => {
    // The sync client: a background call must not drop a scrim over the screen.
    createAppApiClient('sync', { baseURL: 'https://example.org' }, { showProgress: false });

    expect(trackApiActivity).not.toHaveBeenCalled();
    expect(logApiTraffic).toHaveBeenCalledWith(mockInstance, 'sync');
  });
});
