import type { Config } from 'drizzle-kit';

/**
 * The published-config cache, `config.db` (CONFIG_CONVENTIONS §7): a second, separate SQLite file.
 * Run `npx drizzle-kit generate --config drizzle.configdb.ts` only, never migrate/push. Migrations
 * go to ./drizzle-configdb, are bundled into the app, and are applied on device by
 * `ensureConfigDb()` with drizzle's `migrate()`. Never point this at ./drizzle or at
 * src/core/db/schema: those belong to the clinical store.
 */
export default {
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/core/config/published/runtime/storage/schema.ts',
  out: './drizzle-configdb',
} satisfies Config;
