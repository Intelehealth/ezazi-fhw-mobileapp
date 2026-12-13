import { getNetworkStateAsync } from 'expo-network';

/**
 * The legacy NetworkConnectivityManager's `hasInternet`: connected AND the
 * internet reachable. Reset app's offline check. It says nothing about our server.
 */
export async function hasInternet(): Promise<boolean> {
  const state = await getNetworkStateAsync();
  return state.isConnected === true && state.isInternetReachable === true;
}
