import { eq } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

import { logger } from '@/core/utils/logger';

import { configDocument, type configSchema } from './schema';

/** Any synchronous SQLite Drizzle handle on the config schema: expo-sqlite on device, sql.js in tests. */
export type ConfigDbHandle = BaseSQLiteDatabase<'sync', unknown, typeof configSchema>;

/** The whole deployment's document; per-facility scopes would add rows, not tables. */
export const DEFAULT_SCOPE = '';

/** Largest document stored (1 MiB of UTF-8). Bigger documents are used in memory, never saved. */
export const MAX_STORED_BYTES = 1024 * 1024;

/** The last server document that resolved, as sent, plus when it was fetched. */
export interface StoredConfig {
  readonly profileId: string;
  readonly sourceUrl: string;
  readonly schemaVersion: number;
  readonly configVersion: number;
  readonly fetchedAt: number;
  readonly doc: unknown;
}

const utf8Length = (text: string): number => new TextEncoder().encode(text).length;
const sha256 = (text: string): Promise<string> => digestStringAsync(CryptoDigestAlgorithm.SHA256, text);

/**
 * The stored document, or null when there is none. A row whose length or checksum doesn't match,
 * or whose text isn't JSON, is deleted (the next fetch replaces it) and null is returned.
 */
export async function readConfigDocument(db: ConfigDbHandle, scope: string = DEFAULT_SCOPE): Promise<StoredConfig | null> {
  const row = db.select().from(configDocument).where(eq(configDocument.scope, scope)).get();
  if (!row) return null;
  try {
    if (utf8Length(row.doc) !== row.byteLength || (await sha256(row.doc)) !== row.sha256) {
      throw new Error('length or checksum mismatch');
    }
    const doc: unknown = JSON.parse(row.doc);
    return {
      profileId: row.profileId,
      sourceUrl: row.sourceUrl,
      schemaVersion: row.schemaVersion,
      configVersion: row.configVersion,
      fetchedAt: row.fetchedAt,
      doc,
    };
  } catch (error: unknown) {
    logger.warn('[config.db] stored document is damaged; removing it', error);
    deleteConfigDocument(db, scope);
    return null;
  }
}

/**
 * Saves the document in one statement (insert or update), so a kill mid-write leaves the old row
 * or the new one, never half. Returns false, and saves nothing, when it is over `MAX_STORED_BYTES`.
 */
export async function writeConfigDocument(
  db: ConfigDbHandle,
  stored: StoredConfig,
  scope: string = DEFAULT_SCOPE,
): Promise<boolean> {
  const doc = JSON.stringify(stored.doc);
  const byteLength = utf8Length(doc);
  if (byteLength > MAX_STORED_BYTES) {
    logger.warn(`[config.db] document is ${byteLength} bytes, over ${MAX_STORED_BYTES}; not saved`);
    return false;
  }
  const values = {
    profileId: stored.profileId,
    sourceUrl: stored.sourceUrl,
    schemaVersion: stored.schemaVersion,
    configVersion: stored.configVersion,
    fetchedAt: stored.fetchedAt,
    byteLength,
    sha256: await sha256(doc),
    doc,
  };
  db.insert(configDocument)
    .values({ scope, ...values })
    .onConflictDoUpdate({ target: configDocument.scope, set: values })
    .run();
  return true;
}

/** Removes the stored document for a scope. */
export function deleteConfigDocument(db: ConfigDbHandle, scope: string = DEFAULT_SCOPE): void {
  db.delete(configDocument).where(eq(configDocument.scope, scope)).run();
}
