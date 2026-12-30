import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { failure, success, ApiError } from '@ezazi/api-client';
import { ensureConfigDb } from '../runtime/storage/configDb';
import { createConfigTestDb, type ConfigTestDb } from '../runtime/storage/__tests__/helpers/configTestDb';
import { env } from '@/core/config/env';
import { logger } from '@/core/utils/logger';
import { fetchPublishedConfig } from '@/core/api/config.api';
import {
  BACKOFF_MS,
  FIRST_CONFIG_WAIT_MS,
  ensureServerConfig,
  HYDRATION_WAIT_MS,
  STALE_AFTER_MS,
  refreshConfig,
  refreshIfStale,
  resetConfigRuntimeForTests,
  startConfigSync,
  usePublishedConfigStore,
  waitForConfigHydration,
} from '../runtime/configStore';
import { loadConfigSnapshot } from '../runtime/loader';
import { publishedConfigStorage } from '../runtime/storage';

jest.mock('@/core/api/config.api', () => ({ fetchPublishedConfig: jest.fn() }));
jest.mock('../runtime/storage/configDb', () => ({ ensureConfigDb: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { warn: jest.fn(), debug: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const fetchMock = fetchPublishedConfig as jest.Mock;
const T0 = 1_800_000_000_000;

/** A small server document: version plus one change, everything else from the bundled default. */
const serverDoc = (configVersion: number, stage4 = true) => ({
  schemaVersion: 1,
  configVersion,
  features: { stage4: { isEnabled: stage4 } },
});

const current = () => usePublishedConfigStore.getState().config;

let configDb: ConfigTestDb;

beforeEach(async () => {
  await AsyncStorage.clear();
  configDb = await createConfigTestDb();
  (ensureConfigDb as jest.Mock).mockResolvedValue(configDb.db);
  fetchMock.mockReset();
  resetConfigRuntimeForTests();
});
afterEach(() => configDb.close());

describe('before anything is fetched', () => {
  it('runs on the bundled default', () => {
    expect(current()).toMatchObject({ origin: 'bundled', configVersion: 0 });
    expect(current().document.features.stage4.isEnabled).toBe(true);
  });
});

describe('refreshConfig', () => {
  it('applies a newer version and stores the document as sent', async () => {
    fetchMock.mockResolvedValue(success(serverDoc(3, false)));
    await refreshConfig(T0);
    expect(current()).toMatchObject({ origin: 'server', configVersion: 3 });
    expect(current().document.features.stage4.isEnabled).toBe(false);
    expect(await publishedConfigStorage.read()).toEqual({
      profileId: 'default',
      sourceUrl: env.CONFIG_URL,
      schemaVersion: 1,
      configVersion: 3,
      fetchedAt: T0,
      doc: serverDoc(3, false),
    });
  });

  it('ignores the same or a lower version: no new object, no write', async () => {
    fetchMock.mockResolvedValue(success(serverDoc(3)));
    await refreshConfig(T0);
    const applied = current();
    const writes = jest.spyOn(publishedConfigStorage, 'write');

    fetchMock.mockResolvedValue(success(serverDoc(3, false)));
    await refreshConfig(T0 + 1);
    fetchMock.mockResolvedValue(success(serverDoc(2, false)));
    await refreshConfig(T0 + 2);

    expect(current()).toBe(applied);
    expect(writes).not.toHaveBeenCalled();
    writes.mockRestore();
  });

  it('keeps the current config when the server sends a document it rejects', async () => {
    fetchMock.mockResolvedValue(success(serverDoc(3)));
    await refreshConfig(T0);
    const applied = current();
    fetchMock.mockResolvedValue(success({ ...serverDoc(4), schemaVersion: 999 }));
    await refreshConfig(T0 + 1);
    expect(current()).toBe(applied);
    expect((await publishedConfigStorage.read())?.configVersion).toBe(3);
  });

  it('applies and saves a document with one bad field: only that field is put back (field-level tolerance)', async () => {
    fetchMock.mockResolvedValue(
      success({
        ...serverDoc(4, false),
        features: { stage4: { isEnabled: false }, chat: { isEnabled: 'no' } },
      }),
    );
    await refreshConfig(T0);
    expect(current()).toMatchObject({ origin: 'server', configVersion: 4 });
    expect(current().document.features.stage4.isEnabled).toBe(false);
    expect(current().document.features.chat.isEnabled).toBe((await loadConfigSnapshot()).document.features.chat.isEnabled);
    expect((await publishedConfigStorage.read())?.configVersion).toBe(4);
  });

  it('rejects today\'s FHW-shaped response and stays on the bundled default', async () => {
    fetchMock.mockResolvedValue(success({ specialization: [], patient_registration: {}, version: 7 }));
    await refreshConfig(T0);
    expect(current().origin).toBe('bundled');
  });

  it('sends one request when called twice at once', async () => {
    let answer: (value: unknown) => void = () => {};
    fetchMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const first = refreshConfig(T0);
    const second = refreshConfig(T0);
    answer(success(serverDoc(2)));
    await Promise.all([first, second]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('backs off after failures: 1 min, then 5, then 30', async () => {
    fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
    await refreshConfig(T0);
    await refreshConfig(T0 + BACKOFF_MS[0] - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await refreshConfig(T0 + BACKOFF_MS[0]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const second = T0 + BACKOFF_MS[0];
    await refreshConfig(second + BACKOFF_MS[1] - 1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await refreshConfig(second + BACKOFF_MS[1]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const third = second + BACKOFF_MS[1];
    expect(BACKOFF_MS[2]).toBe(30 * 60_000);
    await refreshConfig(third + BACKOFF_MS[2] - 1);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    fetchMock.mockResolvedValue(success(serverDoc(2)));
    await refreshConfig(third + BACKOFF_MS[2]);
    expect(current().configVersion).toBe(2);
    // A success resets the backoff: the next failure waits 1 min again.
    fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
    await refreshConfig(third + BACKOFF_MS[2] + 1);
    await refreshConfig(third + BACKOFF_MS[2] + 1 + BACKOFF_MS[0]);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('a server error reply counts as a failure, so it backs off', async () => {
    fetchMock.mockResolvedValue(failure(new ApiError('api', 'not published')));
    await refreshConfig(T0);
    await refreshConfig(T0 + 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(usePublishedConfigStore.getState().lastCheckedAt).toBeNull();
  });

  it('never throws, even when the request itself throws', async () => {
    fetchMock.mockRejectedValue(new Error('boom'));
    await expect(refreshConfig(T0)).resolves.toBeUndefined();
    expect(current().origin).toBe('bundled');
  });
});

describe('the cache', () => {
  it('is applied on start before the server answers', async () => {
    await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 5, fetchedAt: T0, doc: serverDoc(5, false) });
    fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
    const clock = jest.spyOn(Date, 'now').mockReturnValue(T0 + 1000);
    await startConfigSync();
    expect(current()).toMatchObject({ origin: 'server', configVersion: 5 });
    expect(usePublishedConfigStore.getState().lastCheckedAt).toBe(T0);
    clock.mockRestore();
  });

  it('is kept but not used when this app version rejects it; the next server answer replaces it', async () => {
    await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 5, fetchedAt: T0, doc: { schemaVersion: 99, configVersion: 5, features: { stage4: { isEnabled: false } } } });
    fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
    await startConfigSync();
    expect(current().origin).toBe('bundled');
    expect((await publishedConfigStorage.read())?.configVersion).toBe(5);

    fetchMock.mockResolvedValue(success(serverDoc(6)));
    await refreshConfig(T0 + 1);
    expect(current()).toMatchObject({ origin: 'server', configVersion: 6 });
    expect((await publishedConfigStorage.read())?.configVersion).toBe(6);
  });

  it('is used with a bad field put back: the cached document is not rejected for one field', async () => {
    await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 5, fetchedAt: T0, doc: { schemaVersion: 1, configVersion: 5, features: { stage4: { isEnabled: false }, chat: { isEnabled: 'no' } } } });
    fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
    await startConfigSync();
    expect(current()).toMatchObject({ origin: 'server', configVersion: 5 });
    expect(current().document.features.stage4.isEnabled).toBe(false);
  });

  it('is cleared, never used, when it came from another server or range profile', async () => {
    for (const other of [{ sourceUrl: 'https://another-server.test' }, { profileId: 'nepal' }]) {
      resetConfigRuntimeForTests();
      await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 7, fetchedAt: T0, doc: serverDoc(7, false), ...other });
      fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
      await startConfigSync();
      expect(current().origin).toBe('bundled');
      expect(await publishedConfigStorage.read()).toBeNull();
    }
  });

  it('is cleared when its stored text was damaged', async () => {
    await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 5, fetchedAt: T0, doc: serverDoc(5) });
    configDb.client.run("UPDATE config_document SET doc = replace(doc, '5', '6')");
    expect(await publishedConfigStorage.read()).toBeNull();
    expect(configDb.client.exec('SELECT count(*) FROM config_document')[0].values[0][0]).toBe(0);
  });

  it('is skipped, never thrown, when config.db throws', async () => {
    (ensureConfigDb as jest.Mock).mockRejectedValue(new Error('disk I/O error'));
    expect(await publishedConfigStorage.read()).toBeNull();
    expect(await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 5, fetchedAt: T0, doc: serverDoc(5) })).toBe(false);
    await expect(publishedConfigStorage.clear()).resolves.toBeUndefined();
  });

  it('is skipped, never thrown, when config.db cannot be opened', async () => {
    (ensureConfigDb as jest.Mock).mockResolvedValue(null);
    expect(await publishedConfigStorage.read()).toBeNull();
    expect(await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 5, fetchedAt: T0, doc: serverDoc(5) })).toBe(false);
  });

  it('removes the old AsyncStorage keys, and only those', async () => {
    await AsyncStorage.multiSet([['feature_config', '{}'], ['feature_config_version', '3'], ['published_config_v1', '{}'], ['battery_guard_flag', '1']]);
    fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
    await startConfigSync();
    expect(await AsyncStorage.getItem('feature_config')).toBeNull();
    expect(await AsyncStorage.getItem('feature_config_version')).toBeNull();
    expect(await AsyncStorage.getItem('published_config_v1')).toBeNull();
    expect(await AsyncStorage.getItem('battery_guard_flag')).toBe('1');
  });
});

describe('refreshIfStale', () => {
  it('asks only when the last answer is 2 h old (HLD §12.3) or there was none', async () => {
    expect(STALE_AFTER_MS).toBe(2 * 60 * 60 * 1000);
    fetchMock.mockResolvedValue(success(serverDoc(1)));
    await refreshIfStale(T0);
    await refreshIfStale(T0 + STALE_AFTER_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await refreshIfStale(T0 + STALE_AFTER_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('loadConfigSnapshot (headless)', () => {
  it('reads the cache without fetching', async () => {
    await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 4, fetchedAt: T0, doc: serverDoc(4) });
    const snapshot = await loadConfigSnapshot();
    expect(snapshot.configVersion).toBe(4);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('applying before saving', () => {
  it('runs a newer config from memory even when it cannot be saved', async () => {
    (ensureConfigDb as jest.Mock).mockResolvedValue(null);
    fetchMock.mockResolvedValue(success(serverDoc(3, false)));
    await refreshConfig(T0);
    expect(current()).toMatchObject({ origin: 'server', configVersion: 3 });
  });

  it('saves the same version when it arrives again after a failed save', async () => {
    // The cache read opens config.db; the save then finds it unusable.
    (ensureConfigDb as jest.Mock).mockResolvedValueOnce(configDb.db).mockResolvedValueOnce(null);
    fetchMock.mockResolvedValue(success(serverDoc(3, false)));
    await refreshConfig(T0);
    expect(await publishedConfigStorage.read()).toBeNull();
    const applied = current();

    await refreshConfig(T0 + 1);
    expect(current()).toBe(applied);
    expect((await publishedConfigStorage.read())?.configVersion).toBe(3);
  });

  it('writes once only: the same version arriving after a good save is not written again', async () => {
    fetchMock.mockResolvedValue(success(serverDoc(3)));
    await refreshConfig(T0);
    const writes = jest.spyOn(publishedConfigStorage, 'write');
    await refreshConfig(T0 + 1);
    expect(writes).not.toHaveBeenCalled();
    writes.mockRestore();
  });
});

describe('the splash wait', () => {
  it('ends after HYDRATION_WAIT_MS even when the cache read hangs', async () => {
    jest.useFakeTimers();
    (ensureConfigDb as jest.Mock).mockReturnValue(new Promise(() => {}));
    let finished = false;
    void waitForConfigHydration().then(() => (finished = true));
    await jest.advanceTimersByTimeAsync(HYDRATION_WAIT_MS - 1);
    expect(finished).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(finished).toBe(true);
    jest.useRealTimers();
  });
});

describe('back in the foreground', () => {
  it('asks the server again only when the last answer is 2 h old', async () => {
    let onChange: (state: string) => void = () => {};
    const listen = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler as (state: string) => void;
      return { remove: jest.fn() } as never;
    });
    const clock = jest.spyOn(Date, 'now');
    fetchMock.mockResolvedValue(success(serverDoc(1)));
    clock.mockReturnValue(T0);
    await startConfigSync();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    clock.mockReturnValue(T0 + STALE_AFTER_MS - 1);
    onChange('active');
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    clock.mockReturnValue(T0 + STALE_AFTER_MS);
    onChange('background');
    onChange('active');
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    listen.mockRestore();
    clock.mockRestore();
  });

  it('a cache fetch time ahead of the clock does not hold refreshes off', async () => {
    const future = T0 + 10 * 24 * STALE_AFTER_MS;
    await publishedConfigStorage.write({ profileId: 'default', sourceUrl: env.CONFIG_URL, schemaVersion: 1, configVersion: 5, fetchedAt: future, doc: serverDoc(5) });
    const clock = jest.spyOn(Date, 'now').mockReturnValue(T0);
    fetchMock.mockResolvedValue(failure(new ApiError('network', 'offline')));
    await startConfigSync();
    expect(usePublishedConfigStore.getState().lastCheckedAt).toBe(T0);
    fetchMock.mockClear();
    await refreshIfStale(T0 + STALE_AFTER_MS + BACKOFF_MS[2]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    clock.mockRestore();
  });
});

describe('logging', () => {
  it('logs one line per document, with counts by kind', async () => {
    (logger.warn as jest.Mock).mockClear();
    fetchMock.mockResolvedValue(success({ ...serverDoc(3), features: { stage4: { isEnabled: true }, x1: {}, x2: {} } }));
    await refreshConfig(T0);
    const lines = (logger.warn as jest.Mock).mock.calls.filter(([text]) => String(text).includes('server document'));
    expect(lines).toHaveLength(1);
    expect(lines[0][1]).toMatchObject({ counts: { unknownEntry: 2 } });
  });
});

describe('ensureServerConfig (first launch: Setup waits for the server, as on Android)', () => {
  it('is ready once the server document is applied', async () => {
    fetchMock.mockResolvedValue(success(serverDoc(3)));
    await expect(ensureServerConfig()).resolves.toBe(true);
    expect(current()).toMatchObject({ origin: 'server', configVersion: 3 });
  });

  it('is ready without the network when a server config is already cached', async () => {
    fetchMock.mockResolvedValue(success(serverDoc(3)));
    await refreshConfig(T0);
    resetConfigRuntimeForTests();
    fetchMock.mockReset();
    await expect(ensureServerConfig()).resolves.toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is ready when the server answers with a document this app rejects: the built-in config applies', async () => {
    fetchMock.mockResolvedValue(success({ schemaVersion: 999, configVersion: 3 }));
    await expect(ensureServerConfig()).resolves.toBe(true);
    expect(current().origin).toBe('bundled');
  });

  it('is ready when the server answers "nothing published" (success: false)', async () => {
    fetchMock.mockResolvedValue(failure(new ApiError('api', 'No published config')));
    await expect(ensureServerConfig()).resolves.toBe(true);
  });

  it.each(['network', 'timeout', 'server'] as const)('is not ready when the server cannot be reached (%s), even inside the backoff', async (kind) => {
    fetchMock.mockResolvedValue(failure(new ApiError(kind, 'unreachable')));
    await expect(ensureServerConfig()).resolves.toBe(false);
    // Retry right away: the backoff after a failure does not apply to the first-launch gate.
    fetchMock.mockResolvedValue(success(serverDoc(3)));
    await expect(ensureServerConfig()).resolves.toBe(true);
  });

  it('gives up after FIRST_CONFIG_WAIT_MS when the server never answers, so Retry can show', async () => {
    jest.useFakeTimers();
    fetchMock.mockReturnValue(new Promise(() => {}));
    const ready = ensureServerConfig();
    await jest.advanceTimersByTimeAsync(FIRST_CONFIG_WAIT_MS);
    await expect(ready).resolves.toBe(false);
    jest.useRealTimers();
  });
});
