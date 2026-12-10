import { drizzle, type SQLJsDatabase } from 'drizzle-orm/sql-js';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';

import migrations from '../../../../../../../../drizzle-configdb/migrations';
import { configSchema } from '../../schema';

/**
 * In-memory `config.db` for jest, the same way `core/db/__tests__/helpers/testDb.ts` does it for
 * the clinical store: structure comes from the shipped `drizzle-configdb/` bundle, so a test fails
 * when the migrations drift from `schema.ts`.
 */
export interface ConfigTestDb {
  db: SQLJsDatabase<typeof configSchema>;
  client: Database;
  close: () => void;
}

let engine: SqlJsStatic | null = null;

function applyMigrations(client: Database): void {
  const files = migrations.migrations as Record<string, string>;
  for (const entry of migrations.journal.entries) {
    const sql = files[`m${String(entry.idx).padStart(4, '0')}`];
    if (!sql) throw new Error(`drizzle-configdb journal lists ${entry.tag} but no SQL was bundled`);
    client.run(sql);
  }
}

/** A migrated, empty `config.db`. Call `close()` in `afterEach`. */
export async function createConfigTestDb(): Promise<ConfigTestDb> {
  engine ??= await initSqlJs();
  const client = new engine.Database();
  applyMigrations(client);
  return { db: drizzle(client, { schema: configSchema }), client, close: () => client.close() };
}
