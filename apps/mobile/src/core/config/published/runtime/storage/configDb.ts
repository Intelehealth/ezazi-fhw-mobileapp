import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { deleteDatabaseAsync, openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { logger } from '@/core/utils/logger';

import migrations from '../../../../../../drizzle-configdb/migrations';
import { configSchema } from './schema';

/**
 * `config.db`, the published-config cache (CONFIG_CONVENTIONS §7). Not the clinical store: it is
 * opened before login, kept at logout, and is a disposable cache. When the file is corrupt or its
 * migration fails it is deleted and made again, at most once per run; when it still can't open,
 * storage is skipped and the app runs on the config in memory. Busy, locked, I/O, disk-full,
 * read-only and cannot-open errors never delete anything: they are not the file's fault.
 */
export const CONFIG_DATABASE_NAME = 'config.db';

/** Milliseconds a statement waits for a lock before failing (the headless task shares the file). */
const BUSY_TIMEOUT_MS = 3000;

function createOrm(raw: SQLiteDatabase) {
  return drizzle(raw, { schema: configSchema });
}

export type ConfigDb = ReturnType<typeof createOrm>;

/**
 * `transient`: busy, locked, I/O, disk full, read-only, cannot open, out of memory: never deleted.
 * `corrupt`: the file is damaged. `other`: anything else, e.g. a failed migration.
 */
export type OpenFailure = 'corrupt' | 'transient' | 'other';

const TRANSIENT_ERROR =
  /locked|busy|disk I\/O|IOERR|disk is full|SQLITE_FULL|unable to open|CANTOPEN|readonly|read-only|out of memory|NOMEM|SQLITE_PERM/i;

/** Classifies an open or migrate error by its message (expo-sqlite reports no usable code). */
export function classifyOpenError(error: unknown): OpenFailure {
  const message = error instanceof Error ? error.message : String(error);
  if (TRANSIENT_ERROR.test(message)) return 'transient';
  if (/not a database|malformed|corrupt|encrypted/i.test(message)) return 'corrupt';
  return 'other';
}

let raw: SQLiteDatabase | null = null;
let ready: Promise<ConfigDb | null> | null = null;
let deletedThisRun = false;

async function openAndMigrate(): Promise<ConfigDb> {
  raw = openDatabaseSync(CONFIG_DATABASE_NAME);
  raw.execSync(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  const db = createOrm(raw);
  await migrate(db, migrations);
  return db;
}

async function closeQuietly(): Promise<void> {
  const handle = raw;
  raw = null;
  if (!handle) return;
  try {
    await handle.closeAsync();
  } catch {
    // Already closed or never usable: nothing to release.
  }
}

/** Closes, then deletes through expo-sqlite (never a file unlink, which would leave -wal/-shm/-journal behind). */
async function deleteFile(): Promise<void> {
  await closeQuietly();
  try {
    await deleteDatabaseAsync(CONFIG_DATABASE_NAME);
  } catch (error: unknown) {
    logger.warn('[config.db] could not delete the file', error);
  }
}

async function openWithRecovery(): Promise<ConfigDb | null> {
  try {
    return await openAndMigrate();
  } catch (error: unknown) {
    const failure = classifyOpenError(error);
    await closeQuietly();
    if (failure === 'transient' || deletedThisRun) {
      logger.warn('[config.db] not available this time; the config in memory is used', error);
      return null;
    }
    // Corrupt file or a failed migration: the cache is disposable, so start it again once.
    logger.warn('[config.db] unusable; deleting and creating it again', error);
    deletedThisRun = true;
    await deleteFile();
    try {
      return await openAndMigrate();
    } catch (again: unknown) {
      await closeQuietly();
      logger.warn('[config.db] still unusable; the config in memory is used', again);
      return null;
    }
  }
}

/**
 * The open, migrated `config.db`, or null when it can't be used this time. Every caller shares one
 * attempt; a null result is not kept, so a later call (e.g. after a busy file) tries again.
 */
export function ensureConfigDb(): Promise<ConfigDb | null> {
  if (!ready) {
    ready = openWithRecovery().then((db) => {
      if (!db) ready = null;
      return db;
    });
  }
  return ready;
}

/**
 * Deletes `config.db` and forgets the handle. For "Reset app" only, never logout: config belongs to
 * the deployment. The next `ensureConfigDb()` creates an empty file.
 */
export async function deleteConfigDb(): Promise<void> {
  ready = null;
  await deleteFile();
}

/** Test seam: forgets the handle and the once-per-run delete without touching any file. */
export function resetConfigDbForTests(): void {
  raw = null;
  ready = null;
  deletedThisRun = false;
}
