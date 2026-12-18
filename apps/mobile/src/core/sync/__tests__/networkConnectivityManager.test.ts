import { getNetworkStateAsync } from 'expo-network';

import { hasInternet } from '../networkConnectivityManager';

/**
 * The global mock (jest.setup.js) answers connected and reachable; each case
 * below overrides the next result. Both flags must be true, as the legacy's
 * `isConnected && NET_CAPABILITY_VALIDATED` is.
 */

const networkState = jest.mocked(getNetworkStateAsync);

describe('hasInternet', () => {
  it('is true when connected and the internet is reachable', async () => {
    await expect(hasInternet()).resolves.toBe(true);
  });

  it('is false when connected but the internet is not reachable', async () => {
    networkState.mockResolvedValueOnce({ isConnected: true, isInternetReachable: false });

    await expect(hasInternet()).resolves.toBe(false);
  });

  it('is false when not connected', async () => {
    networkState.mockResolvedValueOnce({ isConnected: false, isInternetReachable: false });

    await expect(hasInternet()).resolves.toBe(false);
  });

  it('is false when the reachability is not known', async () => {
    networkState.mockResolvedValueOnce({ isConnected: true });

    await expect(hasInternet()).resolves.toBe(false);
  });
});
