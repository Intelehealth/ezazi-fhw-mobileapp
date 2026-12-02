# ADR-0003: The published config is cached in its own SQLite file, `config.db`, as one raw document

- **Status:** Accepted
- **Date:** 2026-12-01
- **Decided by:** Mobile module owner
- **Supersedes:** the 2026-11-26 AsyncStorage key `published_config_v1` (never released)

## Context
- The config must be readable before login (Setup, Login), after logout, offline, and by the headless card task.
- The clinical store `localrecords.db` exists only after login (ARCHITECTURE_RULES §6), so config cannot live there.
- AsyncStorage 2.2.0 on Android is SQLite, but reads go through a 2 MiB CursorWindow: a larger value saves fine and then
  can never be read back; the whole store is capped at 6 MB. A Nepal-scale address list alone measured 2.2 MB.
- The FHW Android app keeps config in a separate Room database (`<package>.config-db`), one table per section, replaced by
  `clearAllTables()` plus separate inserts with no transaction; its version is never compared.
- No consumer filters, sorts or joins config: screens look fields up by path, and the headless task reads a snapshot.

## Options considered
- **AsyncStorage key.** Simple; the 2 MiB read cliff fails silently.
- **Tables in `localrecords.db`.** Does not exist before login; deleted at logout.
- **FHW-style table per section.** A migration and an app release for every new section; FHW's clear-then-insert can leave
  half a config.
- **A separate SQLite file holding the raw document.** No size cliff; API changes never need a migration.

## Decision
- `config.db` (expo-sqlite + Drizzle; schema `src/core/config/published/runtime/storage/schema.ts`; migrations generated
  into `drizzle-configdb/` with `drizzle.configdb.ts`, applied by `ensureConfigDb()` with `migrate()`).
- One table, `config_document`: `scope` (key; `''` = the deployment), `profile_id`, `source_url`, `schema_version`,
  `config_version`, `fetched_at`, `byte_length`, `sha256`, and the raw JSON `doc`. Never one table per section.
- Writes are one upsert (`onConflictDoUpdate`); a document over 1 MiB is not saved (used from memory). Reads check length
  and sha256 and delete only a damaged row.
- `config.db` is a cache: it survives logout; when the file is corrupt or a migration fails it is closed, deleted through
  expo-sqlite and created again, at most once per run; a busy, locked, I/O, disk-full, read-only or cannot-open error
  never deletes anything. Reset app must call `deleteConfigDb()` (Reset app is on another branch; agreed for the merge).
- A cached document from another range profile or another config server is never used.
- Large master data (addresses, facilities) never goes in the document: later, a generic catalogue table in `config.db`,
  or the synced clinical tables for people and facilities. Images go to files, indexed by URL and checksum.

## Consequences
- Exceptions to ARCHITECTURE_RULES §6 (a database before login, kept at logout, migrated at boot) and to DB_CONVENTIONS §3
  (a hard delete of a damaged cache row) are recorded in those docs; `config.db` holds no patient or staff data.
- A second migration journal: from the first release that contains `config.db`, every schema change is a new migration
  (the unreleased `0000` was regenerated twice before that).
- Re-decide if: the document needs to exceed 1 MiB, a list over ~1,000 rows or needing search appears, config must be
  joined with clinical data, or partial (per-section) updates arrive.

## Evidence
Device check 2026-12-01 (8.7" tablet, release build): migration bundled and applied; offline start from `config.db`;
1 MB document stored and read back; survives logout. That check used a release build with plain-`http` traffic allowed
for the test server only (a temporary change in the generated `android/` folder, undone afterwards); shipped release
builds refuse plain `http` · `runtime/storage/__tests__/` · storage reviews of 2026-12-01.
