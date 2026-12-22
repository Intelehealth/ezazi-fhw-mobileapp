# G. `development_master` review: what is done, the rules, and what they mean for clinical rules

> **Checked:** 2026-10-14 · `development_master` @ **`c596957`** ("Merge pull request #9 … revamp-sync-module-arpan") · branch `dev_kaveri_clinical_rules` = this commit, nothing else.
> **Read in full:** `DB_CONVENTIONS.md`, the changed parts of `ARCHITECTURE_RULES.md`, `MOBILE_STACK.md`, `README.md`, `RESTRUCTURE_PLAN.md`, `.eslintrc.cjs`, and every file under `src/core/db/` (constants, repositories, schema, `tx.ts`, `init.ts`, `teardown.ts`), plus the session and Home changes.
> **Baseline:** `tsc` green · eslint green · jest 59 suites / 634 tests passing. One run showed a `SplashScreen` timing failure that passes on re-run (flaky, existed before this branch).

---

## 1. What changed (63 commits, 62 by Arpan, 1 by Surendra)

| Area | What is now in the repo |
|---|---|
| **DB layer (done)** | `src/core/db/` split into `schema/` (7 files), `constants/` (6 files), `repositories/` (10 files), `tx.ts` (`transact`), `syncFlags.ts`, `uuid.ts` (`newUuid`), `init.ts` (`ensureSchema`), `teardown.ts` (`teardownDb`); 23 indexes; `relations()`; 20 test specs on an in-memory sql.js database |
| **Uuid dictionary removed** | `tbl_uuid_dictionary` dropped (migration `0001`). Encounter type uuids **and names** now live only in `core/db/constants/encounter.ts`, read with `encounterTypeName(uuid)` |
| **`Stage3_Hour4_1` uuid fixed** | now Android's `…2687888c7f88` (our earlier finding S4-7 is closed) |
| **DB lifecycle** | DB is created only after login, from Home (`dbBootstrap.store.ts` → `ensureSchema()`); deleted on logout (`teardownDb()` in `auth.store.logout`) |
| **Time helpers** | `core/utils/datetime.ts`: `utcIsoTimestamp()` = `yyyy-MM-dd HH:mm:ss` UTC (encounters, obs); `localIsoTimestamp()` = Java ISO local time (patients, visits) |
| **eslint** | 5 new `core/db` rules (section 2.3) |
| **New docs** | `DB_CONVENTIONS.md` (Arpan: "read before any db code"); `ARCHITECTURE_RULES.md` §6 (DB lifecycle, sync/voided types) and **§6b comment budget** |
| **Session** | `SetupScreen` debt closed (`auth.store.login()`); logout deletes the DB |
| **Lockfile** | the stale `packages/clinical-rules` entry was removed |
| **Not changed** | `apps/web`, `packages/*`, the monitor service, the labour-care-guide UI (still mock data). The sync engine is still **not built** (`core/db/sync` is empty) |

---

## 2. Rules we must follow (checklist)

### 2.1 Monorepo and package rules (unchanged, still binding)

- [ ] `packages/*` must never import an app (root eslint enforces it).
- [ ] A new package is additive, so it is allowed. Changing an existing export of a shared package needs a conversation first.
- [ ] Never touch `apps/web` from mobile work.
- [ ] Clinical rules and concept uuids must be identical for every client (ARCHITECTURE_RULES §7): **no per-client branch, no reading `@ezazi/config`.**
- [ ] Package conventions: `main`/`types` → `src/index.ts`; relative imports only (never `@/`); ES2020 only; string unions, no `enum`; vitest tests in `__tests__/`.
- [ ] Add `"@ezazi/clinical-rules": "*"` to `apps/mobile/package.json`, or CI never tests the package.

### 2.2 DB_CONVENTIONS (every rule that touches clinical data)

| # | Rule | What it means for clinical rules |
|---|---|---|
| 1 | Repository functions are **synchronous**, take `on: DbHandle` **last and required**, never import `getDb`, return rows (not payloads), return `null` on a miss | The package never calls the DB. The **engine in `apps/mobile`** calls repositories |
| 2 | Write through `transact((tx) => …, db)`; the callback is **synchronous**; never call `db.transaction` directly; nest by passing `tx` | A card, its `NORMAL` obs and any visit-attribute change go in **one** `transact` |
| 3 | **Parent before child**: visit → encounter → obs | Android's "End Stage 1" wrote the obs **before** the card. RN must write the card first |
| 4 | **Flip `sync` in the same statement** as any server-visible change | Use repositories that already do it (`visitAttribute.upsertLocal`, `visit.closeVisit`) |
| 5 | Explicit column set on conflict; **never** `INSERT OR REPLACE` | Use repositories; no raw SQL |
| 6 | **Never overwrite `tbl_obs.comment`**: it is the alert code and the only input to the risk score | `obs.update` cannot change it (type-level). Alert codes are set **once**, when the obs is written |
| 7 | **No hard deletes**; delete = `voided` | `obs.markVoided` only |
| 8 | **Editing an obs = writing a new obs**; reads take the newest per concept (`created_date DESC`) | Card edit and field population must use "latest per concept", not update-in-place (see 4.4) |
| 9 | The 15 admission values are **obs** under `ENCOUNTER_ADMISSION`, with **no region branch** | Stage 1 start is the same for India and Nepal in RN (Android's Nepal path is not ported) |
| 10 | `getDb()` is lazy; never cache it; never `db.close()` outside `teardown.ts` | The background card engine must check the session first and then call `getDb()` each time (plan decision D10 still applies) |
| 11 | Use existing helpers: `$inferSelect`/`$inferInsert` row types, `constants/*` uuids, `utcIsoTimestamp()`/`localIsoTimestamp()`, `newUuid()`, `encounterTypeName()` | Card times use **`utcIsoTimestamp()`** (same format as Android) |
| 12 | **Encounter types are resolved by uuid constant, never by a DB name lookup** | Our plan's "look up the card uuid by name in the dictionary" is obsolete |
| 13 | `sync` = boolean, `voided` = number; rows from the server are written clean | Use `SYNC_DIRTY`/`SYNC_CLEAN`/`VOIDED_NO` from `syncFlags.ts` |
| 14 | `useLiveQuery` only in components; elsewhere `addDatabaseChangeListener` | The Timeline screen reads live; the engine does not |
| 15 | Tests: `createTestDb()`; mutation-test the writes; run jest from `apps/mobile` only | Engine tests use the real migrated test DB |

### 2.3 eslint (now enforced in `apps/mobile/src`)

| Rule | Effect on our work |
|---|---|
| **No raw uuid literal outside `core/db/constants/`** (and `seeds/`, tests) | No uuid may be written in feature code, services or the engine; import the named constant |
| No `z.uuid()` (use `z.guid()`) | Form schemas |
| No `db.close()` outside `teardown.ts` | — |
| No `.transaction(`; use `transact` | Engine writes |
| No `getDb` import inside `repositories/` | If we add repository functions |

The root eslint (which lints `packages/*`) has **no** uuid rule. The package could hold uuids technically, but it would break the "single source" rule in spirit (section 3.1).

### 2.4 Comment budget (ARCHITECTURE_RULES §6b, hard limits)

- JSDoc or block comments: **at most 5 lines**.
- Multi-line inline comments: **at most 2 lines**.
- Same-line comments: **0–10 words**.
- Comments explain *why*, never *what*. Longer explanations go in a doc.

This applies to the package code too.

---

## 3. What this changes in our clinical-rules plan

### 3.1 Where uuids live: decided by Arpan's work

`core/db/constants/` is now **the single source** of every encounter-type uuid (all 58 cards, `LCG_SOS`, `DELIVERY_OUTCOME_STAGE3`, …) and of the concept uuids.

**Proposal: the package holds no uuids. It works with NAMES and CONSTANT KEYS.**

- **Cards** are identified by their name (`'Stage1_Hour1_1'`). That name is already the value of `ENCOUNTER_TYPE_NAMES` in `encounter.ts`. The mobile engine converts name ↔ uuid using Arpan's map (a small reverse lookup added beside `encounterTypeName`).
- **Fields** refer to concepts by the **constant name** (`concept: 'BASELINE_FHR'`), matching `constants/obs.ts`. The app resolves the key to the uuid with `obsConcepts[key]`. The package can type these keys as a string union, and a mobile test can check that every key exists in `constants/obs.ts`.
- **Benefits:** no duplicate uuids, no conflict with the eslint rule, Arpan's file stays the only source, and the package stays platform-independent.
- **Web** has no uuid constants yet. When web needs them, the right move is to lift `constants/` into a shared package (`@ezazi/types` or a new one), which ARCHITECTURE_RULES §7 already asks for ("concept UUIDs … shared code"). That is a **separate decision with Arpan**, not part of this package.

### 3.2 Android logic already ported as repository functions (reuse, do not rebuild)

| Android | RN repository (`core/db/repositories/…`) | Notes |
|---|---|---|
| `VisitsDAO.getAllActiveVisitByProviderId` | `visit.findActiveVisitsByProvider(providerId, on)` | **Changed vs Android:** checks only the `VISIT_HOLDER` attribute (Android matched any attribute), and ignores a **voided** `VISIT_COMPLETE` (Android counted it) |
| `EncounterDAO.getEncounterByVisitUUIDLimit1` (latest card) | `encounter.findLatestClinicalByVisit(visitUuid, on)` | Same deny-list (`NON_CLINICAL_ENCOUNTER_TYPES`): the G-1 gap still exists here |
| `EncounterDAO.findCurrentStage` | `encounter.findCurrentStageName` | Same text sort |
| `getEncountersByVisitUUID` (Timeline) | `encounter.findTimelineByVisit` | Ascending; includes SOS |
| `createEncountersToDB` (dedupe by type) | `encounter.upsert` | **Changed (2026-12-02):** writes exactly the uuid it is given and never looks for another row; the caller dedupes with `encounter.findUuidByVisitAndType` first (Android's version silently did nothing on a uuid mismatch) |
| `createBulkEncountersToDB` (engine bulk insert) | `core/db/card.writeCard` → `encounter.insertCard` | No dedupe, like Android (`insertManyReplacing` removed 2026-12-18, ADR-0008) |
| SOS encounter | `encounter.insertSos` | Never deduped |
| Delivery outcome encounter | `encounter.insertDeliveryOutcomeStage3` | Never deduped: replaces by uuid, as Android `CONFLICT_REPLACE` (2026-12-14) |
| `isStage3Started` | `encounter.isStage3Started` | |
| `ObsDAO.createObs` / `createEncounterType` (`NORMAL`) | `obs.insertEncounterType({ encounterUuid, value, creator, creatorUuid }, on)` | |
| `checkObsAndCreateMissedObs` (write part) | `obs.insertMissedEncounterMarker` | Deciding **whether** to write it is the caller's job, so it belongs to the package's card-status rule |
| `checkObsAddedOrNt` | `obs.hasDataObs` / `obs.hasRealObs` | `hasRealObs` excludes the missed marker |
| `getEncounterType` → SOS/NORMAL | `obs.getEncounterTypeValue` + `obs.getSosStageHourValue` | Arpan: "resolving it to SOS vs NORMAL is domain logic and belongs in the mapper" → **package** |
| `updateVisitAttribute(DECISION_PENDING)` | `visitAttribute.updateValue` (update only, Android parity) **or** `visitAttribute.upsertLocal` (update or create, skips a no-op) | `upsertLocal` closes our gap S1-3 |
| `upsertVisitAttribute(VISIT_RISK)` | `visitAttribute.upsertLocal` | |
| Risk-score inputs | `obs.getLatestObsByVisitAndConcepts`, `obs.listObsByVisitAndConcept` (cervix trend) | Stage-aware, using `STAGE_1_2_TYPES` / `STAGE_3_TYPES` |
| eLCG badge score (R=2, Y=1) | `obs.getEncounterAlertScore` | |
| Close visit | `visit.closeVisit` + `encounter.insertVisitComplete` | |
<!-- 2026-12-22: rows replaced after the 2026-12-18 development_master merge (ADR-0008 decision 7: upsert writes the uuid it is given, insertManyReplacing removed, cards go through writeCard -> encounter.insertCard). Original text kept for reference:
| `createEncountersToDB` (dedupe by type) | `encounter.upsert` | **Changed:** when a card of that type exists, it now **updates that row, including its time** (Android's version silently did nothing) |
| `createBulkEncountersToDB` (engine bulk insert) | `encounter.insertManyReplacing` | No dedupe, like Android |
| Delivery outcome encounter | `encounter.insertDeliveryOutcomeStage3` | Deduped by type |
-->

**Conclusion:** the DB side of card generation, SOS, missed cards and decision pending already exists. What is missing is exactly the **domain logic**: which card comes next, when, the limits, card status, the SOS label, field sets, validation and alerts. That is the clinical-rules package.

### 3.3 Split of work (respects every rule)

| Piece | Lives in | Uses |
|---|---|---|
| Pure rules: card names, intervals, limits, `decide()`, due times, card status, SOS label/`canRaiseSos`, field sets, validation, alert codes | `packages/clinical-rules` | nothing (no uuids, no DB, no clock, no React) |
| Card engine: scan the active visits, call `decide()`, write cards in one `transact` | `apps/mobile/src/core/services/…` (plan D3) | repositories above + `encounterTypes` constants + `utcIsoTimestamp()` + `newUuid()` |
| Stage starts (End Stage 1, delivery form → Stage 4) | `features/labour-care-guide/data` (or `features/postpartum/data`) | the same, one `transact`, parent before child |

---

## 4. Conflicts and questions for Arpan (before we write code)

| # | Question | Why it matters | Our proposal |
|---|---|---|---|
| A1 | **`obs.comment` values.** DB_CONVENTIONS and the schema say `'R'`, `'Y'`, `''`. Android writes **`'G'` for every normal value** (`PartogramAlertEngine.java:204`, 61 places) and `''` only when the field is empty. `listObsByVisitAndConcept` **skips rows with a blank comment**, so writing `''` for a normal reading would hide it from the trend read | Server data and the risk read depend on it | Keep Android's `'G'`/`'R'`/`''`; ask Arpan to add `'G'` to the docs |
| A2 | **Creator uuid.** Android obs `creator` = **user** uuid (`LoginActivity.java:388`); `provider_uuid` = provider uuid (`:392`). RN stores only `provider.uuid` (as `userUuid`), and the comment in `auth.store.ts` says it is also the obs creator | Every card obs and partogram obs carries a creator | Store `user.uuid` as well (plan D9), in agreement with Arpan, because `auth.store.ts` is shared |
| A3 | **34 concepts missing from `constants/obs.ts`** (checked uuid by uuid): **2** for Stages 1/2 (Urine Acetone `968f9bc2…`, Supervisor Doctor `7a9cb7bc…`); **17** for Stage 4 (blood loss, uterus contracted, urine passed, hematoma, mother plan, and 12 newborn fields; pulse, BP, temperature, respiratory, assessment and both complications already exist); **15** for the delivery form (only sex, Apgar 1/5 and birth weight exist) | The field configs need them; eslint forbids inline uuids | Add them to `constants/obs.ts` (Arpan's file); agree who adds them |
| A4 | **Card write.** Resolved 2026-12-18: `encounter.upsert` no longer dedupes, so it cannot move an existing card's time | Card times drive the whole schedule | Cards go through `writeCard` → `encounter.insertCard` (no dedupe, Android parity), with a "card already exists" check (`findUuidByVisitAndType`) before writing |
| A5 | **Partogram edit model.** Android EDIT mode updates obs by uuid and voids stale ones. DB_CONVENTIONS says "editing = write a new obs; reads take the newest". Also, `obs.findObsUuid` returns the **earliest** row (ported trap) | Field population and edit behaviour | Field population reads newest-per-concept per encounter; edits write new obs. Needs a small read (latest per concept for one encounter) in the obs repository |
| A6 | **Uuids for web.** All uuids are in `apps/mobile`. Web cannot import them | Web's partogram view will need them | Later: move `constants/` into a shared package (ARCHITECTURE_RULES §7). Not blocking for the package (section 3.1) |
| A7 | **Two deviations Arpan already made** from Android: the active-visit check ignores a voided `VISIT_COMPLETE`, and matches only `VISIT_HOLDER` | Both are fixes, but they change which visits get cards | Accept; record them in the card plan as Phase 0 decisions |
| A8 | **`findLatestClinicalByVisit` uses Android's deny-list** (our gap G-1) | A newer non-card encounter stops card generation | The engine filters with `STAGE_TYPES` (the 58 cards), using a new repository read or a filter in code; agree with Arpan |
<!-- 2026-12-22: rows replaced after the 2026-12-18 development_master merge (ADR-0008 decision 7: upsert writes the uuid it is given, insertManyReplacing removed, cards go through writeCard -> encounter.insertCard). Original text kept for reference:
| A4 | **Card write.** `encounter.upsert` now updates an existing card of the same type, **including its time**. If the engine ever ran twice, a card's time would move | Card times drive the whole schedule | The engine uses `insertManyReplacing` (Android parity), with a "card already exists" check before writing |
-->

---

## 5. Updates needed in our earlier documents

| Document | Change |
|---|---|
| `CLINICAL_RULES_PACKAGE_ANALYSIS.md` | Item 1: D2/D3 are done by Arpan (static constants, uuid fixed). Item 2: the package uses constant **keys**, not uuids (section 3.1). Item 5: alert codes `'G'`/`'R'`/`''` (A1). Repo item R1: lockfile entry removed. Add the comment budget to the package conventions |
| `LABOUR_CARD_GENERATION_PLAN.md` | F1 closed; D5 replaced (constants, not dictionary lookup); D9 = A2; Phase 2 removed; Phase 4 uses the repositories in section 3.2; "no DB phase before the sync-module merge" is now satisfied |
| Appendix F | S4-7 closed |
