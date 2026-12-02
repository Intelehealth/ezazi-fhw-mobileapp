import AsyncStorage from '@react-native-async-storage/async-storage';

import { logger } from '@/core/utils/logger';

import { ensureConfigDb } from './configDb';
import { deleteConfigDocument, readConfigDocument, writeConfigDocument, type StoredConfig } from './configDocumentStore';

export type { StoredConfig } from './configDocumentStore';
export { MAX_STORED_BYTES } from './configDocumentStore';
export { deleteConfigDb } from './configDb';

/**
 * Keys of the earlier AsyncStorage caches (the 2026-08 feature flags and the 2026-11-26 document),
 * removed on start. `multiRemove` only these keys: other features keep their own AsyncStorage keys.
 */
const LEGACY_KEYS = ['feature_config', 'feature_config_version', 'published_config_v1'];

/**
 * The published-config cache on `config.db`. Never throws: when the file can't be used, reads
 * find nothing and writes are skipped, and the app keeps the config it has in memory.
 */
export const publishedConfigStorage = {
  async read(): Promise<StoredConfig | null> {
    try {
      const db = await ensureConfigDb();
      return db ? await readConfigDocument(db) : null;
    } catch (error: unknown) {
      // Not a damaged row (that is handled inside): leave the file alone and try again next start.
      logger.warn('[config.db] could not read the stored document', error);
      return null;
    }
  },

  /** True when saved; false when it was too big or the file couldn't be used. */
  async write(stored: StoredConfig): Promise<boolean> {
    try {
      const db = await ensureConfigDb();
      return db ? await writeConfigDocument(db, stored) : false;
    } catch (error: unknown) {
      logger.warn('[config.db] could not save the document', error);
      return false;
    }
  },

  async clear(): Promise<void> {
    try {
      const db = await ensureConfigDb();
      if (db) deleteConfigDocument(db);
    } catch (error: unknown) {
      logger.warn('[config.db] could not remove the stored document', error);
    }
  },

  async removeLegacy(): Promise<void> {
    try {
      await AsyncStorage.multiRemove(LEGACY_KEYS);
    } catch {
      // Harmless leftovers; tried again next start.
    }
  },
};
