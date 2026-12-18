import { AppState, type NativeEventSubscription } from 'react-native';
import { create } from 'zustand';
import type { ConfigIssue, ResolvedConfig } from '@ezazi/services';
import { env } from '@/core/config/env';
import { RANGE_PROFILE } from '@/core/config/rangeProfile';
import { nowMs } from '@/core/utils/datetime';
import { logger } from '@/core/utils/logger';
import { fetchPublishedConfig } from '@/core/api/config.api';
import { resolveFallback, resolveWithFallback } from './fallback';
import { publishedConfigStorage } from './storage';

/** Back in the foreground, ask again once the last answer is this old (HLD §12.3: every 2 h). */
export const STALE_AFTER_MS = 2 * 60 * 60 * 1000;
/** Longest the splash waits for the cached config. It waits for the network only on a device not yet set up (`ensureServerConfig`). */
export const HYDRATION_WAIT_MS = 1000;
/** Longest a device not yet set up waits for its first config before Retry is offered (longer than the 15 s request timeout). */
export const FIRST_CONFIG_WAIT_MS = 20_000;
/** Issues listed one by one in a log line; the rest are counted. */
const LOGGED_ISSUES = 10;
/** Wait after the 1st, 2nd, and 3rd+ failed fetch in a row. */
export const BACKOFF_MS: readonly number[] = [60_000, 5 * 60_000, 30 * 60_000];

/** Milliseconds since `start`, for the debug timing lines (device check, IMPLEMENTATION_PLAN §14). */
const since = (start: number): number => Math.round((performance.now() - start) * 10) / 10;

/** The fallback resolved once at load, with its cost logged. */
function initialConfig(): ResolvedConfig {
  const start = performance.now();
  const config = resolveFallback(RANGE_PROFILE);
  logger.debug(`[PublishedConfig] fallback resolved in ${since(start)} ms`);
  return config;
}

interface PublishedConfigState {
  /** The config every screen and service reads. Starts as the bundled default; never empty. */
  readonly config: ResolvedConfig;
  /** When the server last answered with a document (applied or not). */
  readonly lastCheckedAt: number | null;
}

/** Data only. Change it through the functions below, never `setState` from outside this file. */
export const usePublishedConfigStore = create<PublishedConfigState>(() => ({
  config: initialConfig(),
  lastCheckedAt: null,
}));

let hydration: Promise<void> | null = null;
let inFlight: Promise<boolean> | null = null;
let failures = 0;
let nextAttemptAt = 0;
/** The version `config.db` holds, as far as this run knows (0: none, or one this app version rejects). */
let savedVersion = 0;
let appStateSubscription: NativeEventSubscription | null = null;

/** One log line per document: counts by kind, and the first few issues in full. */
function logIssues(issues: readonly ConfigIssue[], context: string): void {
  if (issues.length === 0) return;
  const counts: Record<string, number> = {};
  for (const issue of issues) counts[issue.kind] = (counts[issue.kind] ?? 0) + 1;
  logger.warn(`[PublishedConfig] ${context}: ${issues.length} issue(s)`, { counts, first: issues.slice(0, LOGGED_ISSUES) });
}

/** Applies a resolved config only when it is newer than the one in use. */
function applyIfNewer(config: ResolvedConfig): boolean {
  if (config.configVersion <= usePublishedConfigStore.getState().config.configVersion) return false;
  usePublishedConfigStore.setState({ config });
  logger.debug(`[PublishedConfig] applied version ${config.configVersion} (${config.origin})`);
  return true;
}

async function readCache(): Promise<void> {
  await publishedConfigStorage.removeLegacy();
  const readStart = performance.now();
  const stored = await publishedConfigStorage.read();
  logger.debug(`[PublishedConfig] cache read in ${since(readStart)} ms: ${stored ? `version ${stored.configVersion}` : 'none'}`);
  if (!stored) return;
  if (stored.profileId !== RANGE_PROFILE || stored.sourceUrl !== env.CONFIG_URL) {
    // Another build or another server's document: never used, so its version can't lock this one out.
    await publishedConfigStorage.clear();
    return;
  }
  const resolveStart = performance.now();
  const result = resolveWithFallback(stored.doc, RANGE_PROFILE);
  logger.debug(`[PublishedConfig] cached document ${result.kind} in ${since(resolveStart)} ms`);
  logIssues(result.issues, 'cached document');
  // Rejected by this app version: kept (not deleted), unused; the next server answer replaces it.
  if (result.kind === 'rejected') return;
  savedVersion = stored.configVersion;
  applyIfNewer(result.config);
  // A fetch time ahead of the device clock (the clock was wrong, then fixed) must not hold refreshes off.
  usePublishedConfigStore.setState({ lastCheckedAt: Math.min(stored.fetchedAt, nowMs()) });
}

/** Loads the cached document once per JS runtime. Every reader awaits the same promise. */
export function hydrateConfig(): Promise<void> {
  hydration ??= readCache().catch((error: unknown) => logger.warn('[PublishedConfig] cache read failed', error));
  return hydration;
}

/** For the splash: waits for the cached config, at most `maxMs`, and never for the network. */
export function waitForConfigHydration(maxMs: number = HYDRATION_WAIT_MS): Promise<void> {
  return Promise.race([hydrateConfig(), new Promise<void>((resolve) => setTimeout(resolve, maxMs))]);
}

const UNREACHED: ReadonlySet<string> = new Set(['network', 'timeout', 'server']);

/** True when the server answered (applied or not); false when it could not be reached. */
async function fetchAndApply(now: number): Promise<boolean> {
  await hydrateConfig();
  const result = await fetchPublishedConfig();
  if (!result.ok) {
    failures += 1;
    nextAttemptAt = now + BACKOFF_MS[Math.min(failures, BACKOFF_MS.length) - 1];
    logger.debug('[PublishedConfig] fetch failed; keeping the current config', result.error);
    // Reached but refused (4xx, `success: false`, "nothing published") counts as an answer; offline, timeout or 5xx does not.
    return !UNREACHED.has(result.error.kind);
  }
  failures = 0;
  nextAttemptAt = 0;
  usePublishedConfigStore.setState({ lastCheckedAt: now });

  const resolveStart = performance.now();
  const resolved = resolveWithFallback(result.data, RANGE_PROFILE);
  logger.debug(`[PublishedConfig] server document ${resolved.kind} in ${since(resolveStart)} ms`);
  logIssues(resolved.issues, 'server document');
  if (resolved.kind === 'rejected') return true;
  // Applied first: when saving fails, the new config still runs from memory until the next start.
  applyIfNewer(resolved.config);
  const { schemaVersion, configVersion } = resolved.config.document;
  // Saved when it is the version in use and config.db is behind it: also when this version was
  // applied earlier but its save failed, so the same version arriving again is saved then.
  if (configVersion !== usePublishedConfigStore.getState().config.configVersion || configVersion <= savedVersion) return true;
  const saved = await publishedConfigStorage.write({
    profileId: RANGE_PROFILE,
    sourceUrl: env.CONFIG_URL,
    schemaVersion,
    configVersion,
    fetchedAt: now,
    doc: result.data,
  });
  if (saved) savedVersion = configVersion;
  return true;
}

/**
 * Asks the server for a newer config. One request at a time: a second call joins the first.
 * After a failure, calls are skipped until the backoff ends. Never throws, never blocks the UI.
 */
export function refreshConfig(now: number = nowMs()): Promise<void> {
  return request(now).then(() => undefined);
}

/** One request at a time; resolves to whether the server answered. Never throws. */
function request(now: number): Promise<boolean> {
  if (inFlight) return inFlight;
  if (now < nextAttemptAt) return Promise.resolve(false);
  inFlight = fetchAndApply(now)
    .catch((error: unknown) => {
      logger.warn('[PublishedConfig] refresh failed', error);
      return false;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * First launch, like the Android FHW app: a device not yet set up waits for the server's config
 * before Setup. True once a server config is in use (from the cache or the server) or the server
 * has answered, even with a document this app rejects or with "nothing published": then the
 * built-in config applies. False only when the server could not be reached within
 * `FIRST_CONFIG_WAIT_MS`; the caller offers Retry. Skips the backoff; never throws.
 */
export function ensureServerConfig(timeoutMs: number = FIRST_CONFIG_WAIT_MS): Promise<boolean> {
  const attempt = (async () => {
    await hydrateConfig();
    const { config, lastCheckedAt } = usePublishedConfigStore.getState();
    if (config.origin === 'server' || lastCheckedAt !== null) return true;
    nextAttemptAt = 0;
    return request(nowMs());
  })();
  const giveUp = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs));
  return Promise.race([attempt, giveUp]).catch(() => false);
}

/** Refreshes when the last answer is older than `STALE_AFTER_MS`, or there was none. */
export function refreshIfStale(now: number = nowMs()): Promise<void> {
  const { lastCheckedAt } = usePublishedConfigStore.getState();
  if (lastCheckedAt !== null && now - lastCheckedAt < STALE_AFTER_MS) return Promise.resolve();
  return refreshConfig(now);
}

/** App start: cache first, then the server, then a re-check whenever the app returns after 2 h. */
export function startConfigSync(): Promise<void> {
  appStateSubscription ??= AppState.addEventListener('change', (state) => {
    if (state === 'active') void refreshIfStale();
  });
  return hydrateConfig().then(() => refreshConfig());
}

/** Test seam: forgets the runtime state between tests. */
export function resetConfigRuntimeForTests(): void {
  hydration = null;
  inFlight = null;
  failures = 0;
  nextAttemptAt = 0;
  savedVersion = 0;
  appStateSubscription?.remove();
  appStateSubscription = null;
  usePublishedConfigStore.setState({ config: resolveFallback(RANGE_PROFILE), lastCheckedAt: null });
}
