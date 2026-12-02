import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * `config.db`: the published-config cache (CONFIG_CONVENTIONS §7). A separate SQLite file from the
 * clinical store (`localrecords.db`): it exists before login, survives logout and holds no patient
 * data. Its migrations live in `drizzle-configdb/`, generated from this file only.
 *
 * One row per scope (`''` today: the whole deployment). The document is the raw JSON text, never
 * split into per-section tables, so a change in the response never needs a migration.
 */
export const configDocument = sqliteTable('config_document', {
  scope: text('scope').primaryKey().notNull().default(''),
  /** The build's range profile when the document was saved. */
  profileId: text('profile_id').notNull(),
  /** The config server it came from; a document from another server is never used. */
  sourceUrl: text('source_url').notNull(),
  schemaVersion: integer('schema_version').notNull(),
  configVersion: integer('config_version').notNull(),
  /** Epoch ms of the server answer. */
  fetchedAt: integer('fetched_at').notNull(),
  /** UTF-8 bytes of `doc`; checked on read. */
  byteLength: integer('byte_length').notNull(),
  /** sha256 (hex) of `doc`; checked on read, so silent corruption is caught. */
  sha256: text('sha256').notNull(),
  doc: text('doc').notNull(),
});

export const configSchema = { configDocument };

export type ConfigDocumentRow = typeof configDocument.$inferSelect;
