# `core/db` conventions

**Read this before writing anything under `src/core/db`, or anything that calls it.**

Five of these rules are enforced by eslint and two by the type system; see section 8. The rest
compile, lint and typecheck clean — that is the layer of correctness no tool can see. Most rules
exist because the legacy Android app got them wrong and we know what it cost.

Companion docs: `ARCHITECTURE_RULES.md` (§6 DB lifecycle) · `MOBILE_STACK.md` (layout).

---

## 1. The shape of a repository function

```ts
export function createPatient(uuid: string, input: PatientInput, on: DbHandle): void {
  on.insert(patient).values({ ...input, uuid, sync: SYNC_DIRTY }).run();
}
```

Five rules, all load-bearing:

**Synchronous — no `Promise`.** Both drivers are `BaseSQLiteDatabase<'sync', …>`; expo-sqlite runs
`stmt.executeSync()` underneath. A `Promise` return would be a fiction, and an `await` inside a
transaction callback breaks it (see §2).

**`on: DbHandle` last, and REQUIRED.** Never give it a `getDb()` default. With a default, omitting it
inside a transaction silently writes *outside* that transaction and compiles clean. Required makes it
`TS2554: Expected 3 arguments, but got 2`.

**Repositories never import `getDb`.** They reach the database only through the handle they are
given. If you find yourself importing it, the function is doing something it should not.

**Return rows, never payload shapes.** `Patient`, not `PatientDTO`. Push/pull field names belong to
the sync mapper — the repository must not know which names the wire uses for its fields.

**Return `null` on a miss, never `''`.** The legacy returned empty strings, so a failed attribute-type
lookup wrote rows with a blank `person_attribute_type_uuid` instead of failing.

One file per table under `repositories/`. `schema/` and `constants/` group by domain instead, so the file names do not line up one to one.

**A timeline card spans two tables, so its writer is `core/db/card.ts`, not a repository** (added
2026-10-27, Kaveri). `writeCard` writes the encounter and its `NORMAL` marker obs for every timer and
stage-start card, Stage 1's first card included, which Android leaves unmarked. SOS cards carry their
`SOS_STAGE_HOUR` label instead and are written by the labour repository.

---

## 2. Transactions

```ts
transact((tx) => {
  insertAdmission({ ... }, tx);
  obsRepo.writeAdmissionValues({ ... }, tx);   // same tx — both land, or neither does
}, db);
```

That composition belongs in `core/useCases` — `admissionWrites.recordAdmission` writes this
pair (after the visit and its attributes, for a new visit) in one transaction. A screen calls the
use case, never the two writers.

**The callback must be synchronous.** `transact` rejects an async callback at compile time
(`Type 'Promise<void>' is not assignable to type 'never'`). This is not a style preference: drizzle
runs `COMMIT` the moment the callback returns, so an async callback commits before its `await`s run,
a rejection never rolls back, **and the caller still receives the rejection** — the code believes it
failed while the data is on disk.

**Never `db.transaction(...)` directly.** Use `transact`, which carries the guard.

**Nest by passing the handle**: `transact(fn, tx)` issues a SAVEPOINT. A second `BEGIN` would throw.

**Parent before child.** Patient before patient attributes, visit before encounters, encounter before
obs. The legacy writes children first and survives only because there are no foreign keys; it breaks
the moment `foreign_keys = ON`.

---

## 3. Non-negotiables — breaking these corrupts clinical data

**Flip `sync` in the same statement that changes server-visible state — and for a child row, flip the parent's too.** Miss it and the change never
reaches OpenMRS. `closeVisit` sets `enddate` and `SYNC_DIRTY` together; anything new must too. A child row (obs, patient attribute, visit
attribute) is collected only through its parent, so never call a repository writer for one —
go through `core/useCases`, which pairs the child write and the parent's flag in one
transaction (`CLAUDE.md` tripwire 10). The push reply and the pull may mark child rows, from
`core/sync` only. *(Arpan, 2026-12-11. Built 2026-12-13: Steps 35 to 37, commit `34adf09`.)*

**Explicit column sets on conflict. Never a whole-row replace.**

```ts
.onConflictDoUpdate({ target: patient.uuid, set: values })   // yes
```

SQLite's `INSERT OR REPLACE` is DELETE+INSERT, so any column the server omitted reverts to its DDL
default. That is the legacy bug that un-voids a server-voided visit on **every re-sync**.

⚠️ **This looks like a second bug and is not — settled 2026-12-02. Do not "fix" it.** Every pull
writer builds ONE `values` object carrying `sync: SYNC_CLEAN` and passes it to both `.values()`
and `onConflictDoUpdate({ set })` (`repositories/visit.ts`, and six more files do the same). Read
on its own that says a pull overwrites a locally dirty row and clears its flag. It cannot happen:
**the pull is a delta and patient rows are device-written only**, so the server never sends back a
newer copy of a row this device is still holding unsent. Leave the reused `values` object exactly
as it is, and do not add a conflict guard — read the settled note at the top of Group 7 in
`.notes/SYNC_PLAN.md` first. Only evidence from a real pull reopens it.

<!-- Superseded 2026-10-23 (Kaveri): Android's live alert engine (getAlertNameUpdated on
whitelabel-master) writes only 'R' and 'G'; the 'Y' codes exist only in its unused older function.
Original text kept for reference:
**Never overwrite `tbl_obs.comment`.** It is not a note. It holds an alert code — `'R'` severe,
`'Y'` warning, `''` — and is the **sole input to the risk score**. The legacy's
`markedAsVoidedObsToDb` stomps it, destroying whatever alert was there.
-->
**Never overwrite `tbl_obs.comment`.** It is not a note. It holds an alert code — `'R'` past the
alert threshold, `'G'` within it, `''` when the field is empty — and is the **sole input to the risk
score**. Codes and the risk score are computed in `@ezazi/clinical-rules`, as Android's
`getAlertNameUpdated` and `VisitAlertProcessor` do. Obs that are never coded keep Android's value:
NULL for infusion, "No", note, SOS label and NORMAL marker obs; `''` for medicine and Missed rows. The legacy's `markedAsVoidedObsToDb` stomps it, destroying whatever alert was there. The one writer that changes it is `obs.rewriteCardObs`, an edited card's save, and only together with the value it codes (2026-10-31).

**Never overwrite `tbl_obs.comment` in a local write.** It is not a note. It holds an alert code — `'R'` severe,
`'Y'` warning, `''` — and is the **sole input to the risk score**. The legacy's
`markedAsVoidedObsToDb` stomps it, destroying whatever alert was there. The pull is not a local
write: it stores the `comment` the server sends, as the legacy does. *(Scoped 2026-12-09. Arpan on
the pull, 2026-12-08: "let's just handle this in the same way legacy does.")*

**No hard deletes of clinical data. Anywhere.** Deletion is the `voided` flag. The one exception is `tbl_user_credentials`, which has neither a `voided` nor a `sync` column and syncs with nothing: `replaceCurrentUser` clears the single row before inserting the new one. A second, non-clinical exception is `tbl_dr_speciality`, a list of names: a pulled speciality deletes any other row with the same name, as the legacy's `value TEXT UNIQUE` with REPLACE did (`providerAttribute.upsertSpeciality`). *(Added 2026-12-16, Arpan: "go with A".)*

**The 15 admission values are obs, not patient attributes** — bed number, admission date/time,
gravida, parity, LMP, EDD, labour onset, membrane rupture, risk factors, hospital, doctors.
Written as obs under `ENCOUNTER_ADMISSION`, read back through the obs repository. There is no
attribute fallback and no region branch. Five registration-only values stay attributes: registration
number, profile-image timestamp, alternate number, registration start time, and the patient phone
number. **Decided 2026-12-09 (Arpan):** "store it as a patient attribute within the attribute table
... do not store it within the phone_number columns." **Built 2026-12-09:** Steps PHONE-1 to PHONE-5
in `.notes/SYNC_BUILD_PLAN.md` (commits `fec6536` to `0953eec`). Registration no longer writes
`tbl_patient.phone_number`; the column stays for now.

<!-- Superseded 2026-10-31 (Kaveri): an edited card is now saved as Android does, rewriting its rows
in place, until the write-new question is decided (see LABOUR_OPEN_POINTS.md). Original text kept for reference:
**Editing an obs means writing a new one.** Reads take the first row per concept ordered by
`created_date DESC`, so the latest wins and the previous value survives as history.
-->
**An edited card rewrites its rows in place, as Android** (decided 2026-10-31, Kaveri, until the
write-new question is settled). `buildEditedCardObs` names each row to rewrite by uuid and
`obs.rewriteCardObs` overwrites its value with that value's own alert code, unvoided and unsynced; a
field with no row gets a new one and a stale "No" is voided. Medicines and notes follow Android's
lists: a new or edited medicine is a new row and the old one is not voided (an open point in
`LABOUR_OPEN_POINTS.md`).

---

## 4. Database lifecycle

**`getDb()` is lazy and memoised. Never cache it in a module const.** The database must not exist before
the first login; an eager open silently creates `localrecords.db` at import time. A cached handle
also survives Reset app, pointing at a deleted file — logout itself deletes nothing. *(Until
2026-12-15 this said the database must not exist "for a logged-out user": logout keeps it.)*

**Never call `db.close()` outside `teardown.ts`.** The legacy `getAllVisits` closes the shared handle
and breaks every call after it.

**`drizzle-kit generate` only — never `migrate` or `push`.** And do not regenerate casually:
`drizzle/` is bundled into the app and the journal is an identity contract with installed devices.
A new journal timestamp makes the migrator re-run 16 bare `CREATE TABLE`s against an existing
install, which throws — **every device needs `adb uninstall` first.**

**`openDatabaseSync(…, { enableChangeListener: true })` is mandatory**, or `useLiveQuery` never
updates and the UI just looks frozen.

---

## 5. Use what already exists

| Need | Use | Not |
|---|---|---|
| A row type | `typeof patient.$inferSelect` | a hand-written interface |
| An insert shape | `typeof patient.$inferInsert` | a hand-written interface |
| An OpenMRS uuid | `constants/{entity}.ts` | an inline literal |
| A `modified_date` | `localIsoTimestamp()` / `utcIsoTimestamp()` | `new Date().toISOString()` |
| An id | `newUuid()` from `core/db/uuid` | `expo-crypto` directly |
| An encounter type NAME | `encounterTypeName(uuid)` from `constants/encounter` | a database lookup |

**Do not hand-write row types.** `$inferSelect` derives them from the schema; a parallel interface
drifts the moment a column changes.

**Resolve types by uuid constant, never by a database name lookup.** `constants/encounter.ts` holds
every encounter type — uuid AND name — and `encounterTypeName(uuid)` reads it without touching the
database. There is no `tbl_uuid_dictionary`: it held exactly this mapping and was dropped on
2026-10-12 (migration `0001`). The legacy looked names up in that table, which an upgraded device
never re-seeded, so a miss returned `''` and the caller silently wrote nothing.

**Two timestamp helpers, deliberately.** Each column takes the clock the legacy uses for it. Arpan,
2026-12-15: "Every place where legacy fills the data in UTC, we should fill it in UTC too." Patient
`modified_date` carries local time on a local create or edit, encounter and obs rows carry UTC. Both
reach the server. Visit
`modified_date` is local too; that one is ours, as the legacy leaves it NULL on the visits it
creates. Match the column you are writing. *(Changed 2026-12-16: until then this said "Patient rows
carry local time" and "That split is the legacy's", but the legacy writes a new patient's
`dateCreated` and the registration start time in UTC.)* *(Changed 2026-12-16, legacy fix B4: a
pulled patient's `modified_date` is UTC, as the legacy pull stamps it (`PatientsDAO.java:82`). It is
still our write time, not the server's. Until then this said patient `modified_date` carries local
time, with no exception.)*

**UTC exceptions.** These columns hold UTC `yyyy-MM-dd HH:mm:ss` (`utcIsoTimestamp()`), as the legacy
writes them. Visit `startdate` is UTC even though the visit's `modified_date` is local.

| Table | UTC columns | Legacy |
|---|---|---|
| `tbl_patient` | `dateCreated`, `modified_date` (pull only, `upsertPatients`) | `AddNewPatientActivity.java:139`, `PatientsDAO.java:82` |
| `tbl_patient_attribute` | `value` of the registration start time attribute | `PrivacyNoticeActivity.java:113` |
| `tbl_visit` | `startdate` | `AdmissionWriter.kt:37` |
| `tbl_encounter` | `encounter_time`, `modified_date` | `AdmissionWriter.kt:106`, `EncounterDAO.java:165` |
| `tbl_obs` | `created_date`, `modified_date` (ours) | `AdmissionWriter.kt:116`; ours `obs.ts:93-99` |

One date-only exception: a date of birth from a typed age is the UTC day that many years back, as
`yyyy-MM-dd` (`utcDateYearsAgo()`; `PatientPersonalInfoFragment.java:450-464`, `:559-562`). A picked
date of birth is stored as picked. *(Added 2026-12-16, `681d26a`.)*

---

## 6. Compiles, lints, typechecks — and still does not work

**`db.query.x.findMany()` returns the query, not rows.** On a sync driver you must call `.sync()`.

**`useLiveQuery` is component-only.** In stores and the sync engine use `addDatabaseChangeListener`
on the raw handle. It can also miss `JOIN`/`with:` changes — prefer per-table queries.

**`z.guid()`, never `z.uuid()`.** zod v4's `uuid()` *rejects* OpenMRS uuids, so every uuid field
silently fails validation.

**Metro `sql` sourceExt + babel `inline-import` are load-bearing.** Drop either and release builds
ship an **empty database**.

---

## 7. Testing

**`createTestDb()` from `__tests__/helpers/testDb.ts`** gives a migrated in-memory database per test.
It applies the real shipped `drizzle/` bundle, so a test fails if the migrations drift from
`schema/`.

**Mutation-test the writes.** Break the rule the test claims to guard and confirm it fails. A guard
that cannot fail is decoration — this caught a real gap in the SOS dedupe tests, where the test
exercised a different code path from the guard it claimed to cover.

**Skip tests for single-column getters.** They restate the query and catch nothing.

**Run jest from `apps/mobile`, never the repo root.** The root has no jest config, so `npx jest`
there runs unconfigured across the whole monorepo — including `apps/web` and `packages/*`, which use
**vitest** — and produces a wall of parse errors that mean nothing.

Native modules cannot load in Node. `expo-crypto` is mocked globally in `jest.setup.js` via
`setupFilesAfterEnv` — **not** `setupFiles`, which the jest-expo preset owns and which breaks the RN
runtime if replaced.

---

## 8. What eslint does and does not cover

**Covers import boundaries** — which layer may import which — **plus five of the rules above**,
added 2026-10-12:

| rule | section | eslint catches |
|---|---|---|
| a raw uuid literal outside `constants/` | §5 | `no-restricted-syntax` |
| `z.uuid()` instead of `z.guid()` | §6 | same |
| `db.close()` outside `teardown.ts` | §4 | same |
| `.transaction(` instead of `transact` | §2 | same |
| `getDb` imported inside `repositories/` | §1 | same |

**The type system catches two more**, and these cannot be forgotten: a missing `DbHandle` argument,
and an async `transact` callback.

**Everything else is still on you.** `npm run lint` passing means your placement is compliant and
those five mistakes are absent. It does not mean the code is correct — nothing checks that you
flipped `sync` in the same statement, or that you did not overwrite `tbl_obs.comment`.

---

## 9. Per-table specifics

<!-- Superseded 2026-10-27 (Kaveri): the Missed marker's filled columns were added as a fifth. Original text kept for reference:
Four behaviours that are not guessable from the schema.
-->
Five behaviours that are not guessable from the schema.

**`obs.getAdmissionValues` is latest-wins, so admission values are never UPDATED.** It orders by `created_date DESC` and takes the first row per concept. Correcting a value means **writing a new obs**; the previous one survives as history. There is no update path and no write-once restriction — do not add either. This is also why `writeOne` always sets `created_date`: four legacy writers left it NULL, and a NULL sorts arbitrarily under that `ORDER BY`, which breaks latest-wins outright.

**Which encounter writer dedupes, and which does not.** `upsertMany` is the pull path: it writes
the server's rows clean (`writeFromServer`, `SYNC_CLEAN`). `upsert` is the local path: it writes
exactly the uuid it is given, dirty, and never looks for another row — reusing an encounter is the
caller's job (`findUuidByVisitAndType` first, then mint only on a miss). The dedupe moved out of the
writer onto the caller on 2026-12-02 (`a201b1db`), which is why the two are the whole set: a third
bulk writer that skipped the dedupe existed on `development_master` and was dropped in the merge,
since `upsert` already does its job. *(Added 2026-12-18 with that merge.)*

**The Missed marker fills `creatoruuid` and `created_date`** (added 2026-10-27, Kaveri). Android's
`checkObsAndCreateMissedObs` leaves both NULL; ours goes through `writeOne` like every other obs, so it
sorts and pushes the same way.

**The visit-attribute pull is whitelisted.** `visitAttribute.upsertManyFromPull` inserts only the types in `PULLED_VISIT_ATTRIBUTE_TYPES`, compared ignoring case as the legacy's `equalsIgnoreCase` did (a pair already held is always updated); *(until 2026-12-16 this said "writes only", and the match was case-sensitive; legacy fix L6)* the server offers far more than we store. An unrecognised type is returned in `skipped`, not dropped silently — so a new server attribute shows up as a reported skip rather than as missing data nobody noticed.

**`tbl_location` is write-only.** Pull-sync fills it and nothing in the legacy app reads it — it appears in zero JOINs. The `location` repository is insert-only plus the two reads added to make the writes testable. Do not build a read API for it on spec.

**`constants/literals.ts` sits outside the uuid sweep.** It holds column values (`'Organizational: Doctor'`), not uuids, so the test asserting every value in `constants/` is a well-formed 36-char uuid would fail on it. It is closed by its own test in `__tests__/constants.test.ts`, which asserts the file holds no uuid-shaped value. **`constants/patient.ts` was the second such file until 2026-12-03** — it held the four patient-attribute type NAMES, resolved to uuids at write time against `tbl_patient_attribute_master`. It holds those uuids directly now, that table is gone, and the file is in the sweep like every other.

## 10. `config.db` — the published-config cache (decided 2026-12-01)

Everything above is about the clinical store, `localrecords.db`. `config.db` is a second SQLite file with its own rules ([ADR-0003](docs/adr/0003-config-cache-in-config-db.md)); the exceptions to ARCHITECTURE_RULES §6 are listed there.

- **What it holds:** one table, `config_document`, one row per scope (`''` = the deployment): the raw JSON of the last server document, its `byte_length` and `sha256`, `profile_id`, `source_url`, `schema_version`, `config_version`, `fetched_at`. No patient or staff data. **Never add a table per config section**: a change in the response must never need a migration. Later, large master-data lists get one generic catalogue table and images one asset index (ADR-0003), by a new migration.
- **Where the code lives:** `src/core/config/published/runtime/storage/` only (`schema.ts`, `configDb.ts`, `configDocumentStore.ts`). Never in `src/core/db`, never through `getDb()`, `DbHandle` or `transact()`, which are typed to the clinical schema. Its schema is never exported from `core/db/schema`.
- **Migrations:** `npx drizzle-kit generate --config drizzle.configdb.ts` only, into `drizzle-configdb/` (its own journal; §4's identity rule applies to it too from its first release). Applied on device by `ensureConfigDb()` with `migrate()` at app start, and by `loadConfigSnapshot()` once headless code reads config (none does yet).
- **Opening:** one memoised opener with `PRAGMA busy_timeout`; no `enableChangeListener` (nothing live-queries it; its table names start with `config_`, so the clinical `onTablesChanged` listener never matches them).
- **Writes:** one statement, `insert … onConflictDoUpdate` on `scope`; never `.transaction()`. A document over 1 MiB is not saved.
- **Deletes (exception to §3 "no hard deletes"):** a row whose length or checksum doesn't match is deleted, because it is a cache the next fetch replaces. The whole file is deleted only when it is corrupt or its migration fails, at most once per run: close, then `deleteDatabaseAsync` (never a file unlink), then reset the memo. Busy, locked, I/O, disk-full, read-only or cannot-open errors never delete anything (`classifyOpenError`, tested).
- **Lifecycle:** created before login, kept at logout (tested). Reset app must delete it with `deleteConfigDb()` (Reset app is on another branch; agreed for the merge).
- **Tests:** `runtime/storage/__tests__/helpers/configTestDb.ts` builds it on sql.js from the shipped `drizzle-configdb/` bundle, the same way §7 does for the clinical store.

