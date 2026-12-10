import type { ResolvedConfig } from '@ezazi/services';
import { hydrateConfig, usePublishedConfigStore } from './configStore';

/**
 * The config for code without React: headless tasks and services. Reads the cache once per JS
 * runtime, never fetches. In the app process it returns what the screens see.
 */
export async function loadConfigSnapshot(): Promise<ResolvedConfig> {
  await hydrateConfig();
  return usePublishedConfigStore.getState().config;
}
