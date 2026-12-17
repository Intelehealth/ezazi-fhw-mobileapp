# Labour Card Generation Plan — Stage 1, 2 and 4 cards (encounters), same as Android

> **Status:** ☐ Phase 0 in review — no code yet · **Created:** 2026-10-09 · **Scope:** `apps/mobile/` (+ one new shared package if D1 is approved)
>
> **Delivers:** automatic generation of the labour-monitoring cards (encounters) for **Stage 1, Stage 2 and Stage 4**, behaving exactly like the Android app on branch [`ezazi_sprint_47_whitelabel_master`](https://github.com/Intelehealth/elcg-fhw-mobileapp/tree/ezazi_sprint_47_whitelabel_master). This is a technology shift: functionality stays identical unless a developer decides otherwise (each such decision is recorded in Phase 0).
>
> **Out of scope:** Stage 3 (the one-time delivery form), the Timeline UI on real data, SOS, visit completion. See *Deferred*.
>
> **Must not change:** Android's encounter-type names and UUIDs, its time format, the DB schema (no migration is needed), the other workstream's DB-lifecycle code, `apps/web`.

## Ground rules

- One commit per phase. Every phase ends green (`npx tsc --noEmit && npm run lint && npx jest`) and can be reverted on its own. The plan is ticked in the same commit.
- **Android is the specification.** Every behaviour below cites the Android file it comes from. A deviation is allowed only as a Phase 0 decision.
- **Add first, switch on later.** Phases 1–5 add code that nothing calls. Phase 6 switches it on.
- **No DB phase before the sync-module branch is merged.** It owns the DB lifecycle (lazy `getDb()`, `ensureSchema()`, seeds) that phases 2+ build on.
- No new tables and no migration: cards use the existing `tbl_encounter`, `tbl_obs` and `tbl_visit_attribute`.

---

## Android behaviour to reproduce

Android sources are relative to `app/src/main/java/org/intelehealth/ezazi/`.

### Stage map

Android's `Stage3_*` cards are the **user-facing Stage 4** (postpartum). The user-facing Stage 3 is the delivery form (`DELIVERY_OUTCOME_STAGE3` encounter).

| Stage (UI) | Android card names | Card interval | Cards | After the last card |
|---|---|---|---|---|
| Stage 1 | `Stage1_Hour1_1` … `Stage1_Hour15_2` (2 per hour) | 30 min | 30 | 30 min after `Stage1_Hour15_2` (15 h) → decision pending |
| Stage 2 | `Stage2_Hour1_1` … `Stage2_Hour5_4` (4 per hour) | 15 min | 20 | 15 min after `Stage2_Hour5_4` (5 h) → decision pending |
| Stage 3 | `DELIVERY_OUTCOME_STAGE3` (form) | one-time | — | out of scope |
| Stage 4 | `Stage3_Hour1_1…1_4`, `Stage3_Hour2_1…2_2`, `Stage3_Hour3_1`, `Stage3_Hour4_1` | 15 min in hour 1, 30 min in hour 2, 60 min in hours 3–4 | 8 | 60 min after `Stage3_Hour4_1` (4 h) → decision pending |

Sources: `partogram/CardGenerationEngine.java` (stages 1–2, `getNextEncounterTypeName` 322–352, limits 275–285 and 390–400), `partogram/utils/Stage3EncounterHelper.kt` (Stage 4, 6–68).

**Stage 4 timeline from its first card at T0:** `H1_1` T0 · `H1_2` +15 · `H1_3` +30 · `H1_4` +45 · `H2_1` +60 · `H2_2` +90 · `H3_1` +120 · `H4_1` +180 · decision pending +240 min. The interval is taken from the **latest** card's hour.

### The scan (how a new card is created)

Source: `CardGenerationEngine.scanForNewCardEligibility()` (55–188), run by `PartogramCounterJob` (a 60 s `CountDownTimer`, aligned to the minute) inside `CallListenerBackgroundService` (foreground service, `dataSync`). The service is started from Home after login and stopped on logout.

Every minute, for each **active visit** of the logged-in provider:

1. **Latest card** = the visit's latest non-voided encounter, excluding `VISIT_COMPLETE`, `LCG_SOS` and `ENCOUNTER_ADMISSION`, ordered by `encounter_time DESC` (`EncounterDAO.getEncounterByVisitUUIDLimit1`, 384). Its name comes from `tbl_uuid_dictionary`.
2. `minutes = floor((now − latest.encounter_time) / 60 000)` (klivekit `DateTimeUtils.getMinDiffWithCurrentDate`).
3. If `minutes ≥ interval(latest)`:
   - latest is the stage's last card → **close at limit**: set the visit attribute `DECISION_PENDING` to `'true'` (only if not already `'true'`), set the visit's `sync = 'false'`, notify the UI;
   - otherwise → **create the next card**.
4. Else if `minutes == interval − 1` (29 / 14 / 14·29·59) → start a background sync (**pre-sync**).
5. After all visits: bulk-insert the new cards. If any were inserted → notification "Alert!" / "Time to collect the History data!" with the `al_1` sound (single notification id `100`), play `al_1` if no phone call is active, and refresh the Timeline.

**Active visit** (`VisitsDAO.getAllActiveVisitByProviderId`, 580): not voided, `enddate` empty, no `VISIT_COMPLETE` encounter, and a visit attribute whose value is the provider uuid.

**Rolling schedule — no backfill.** A new card's `encounter_time` is the moment it is generated, and the next card is measured from that. If scans stop for 2 h (device off, app killed), only **one** card is created when scanning resumes, and later cards follow from it. Card times are therefore "about" T0 + n × interval, and delay accumulates.

### What a generated card writes

`CardGenerationEngine.createNewEncounter` (221–264):

| Row | Fields |
|---|---|
| `tbl_encounter` | random `uuid`, `visituuid`, `encounter_time` = now as `yyyy-MM-dd HH:mm:ss` **UTC** (`AppConstants.UTC_FORMAT`), `provider_uuid` = provider, `encounter_type_uuid` = dictionary uuid of the card name, `sync 'false'`, `voided 0`, `privacynotice_value 'true'`, `modified_date` now |
| `tbl_obs` | concept `ENCOUNTER_TYPE` (`d1fb190a-…`), value `NORMAL`, `creator` / `creatoruuid` = **user uuid** (`SessionManager.getCreatorID`), `created_date` now |

### How each stage's first card is created

| Stage | Where (Android) | What it writes |
|---|---|---|
| 1 | `activities/admission/persistence/AdmissionWriter.kt` (`write` 32–52, `insertStageOneEncounter` 133–147) | Same transaction as the new visit, its attributes (`DECISION_PENDING = 'false'`) and the admission encounter. `Stage1_Hour1_1`, time now. **No** `NORMAL` obs. |
| 2 | `TimelineVisitSummaryActivity.cancelStage1ConfirmationDialog` (1124–1135), user taps "End Stage 1" | `NORMAL` obs + `Stage2_Hour1_1`, time now. `DECISION_PENDING → 'false'` and visit `sync 'false'` (`updateVisitDecisionPendingFlag`, 1374). |
| 4 | `stage3/db/DeliveryDetailsRepository.saveDeliveryDetails`, after the delivery form | `DELIVERY_OUTCOME_STAGE3` encounter + its obs, then `Stage3_Hour1_1` (`EncounterDAO.createStage3FirstEncounter`, 915; **no** `NORMAL` obs), `DECISION_PENDING → 'false'`, visit unsynced, `VISIT_RISK` upserted to `'0'`. |

Stage 1 ends only when the user taps "End Stage 1"; the engine never moves a visit to Stage 2 by itself. Android's `hourNumber >= 21` branch is unreachable because of the 15-hour limit.

### Related behaviour this plan must not break

- **SOS** (`TimelineVisitSummaryActivity.collectEmergencyData`, 1440): writes a separate `LCG_SOS` encounter plus an obs `SOS_STAGE_HOUR = "StageX_HourY_SOSn"`. The schedule ignores it because `LCG_SOS` is excluded from "latest card".
- **Missed cards** (`TimelineAdapter` ~175–260, `ObsDAO.checkObsAndCreateMissedObs`): only the latest card is writable, unless decision pending is set or the visit is complete. When the Timeline **displays** an older card with no obs, Android inserts an obs `MISSED_ENCOUNTER` (`35c3afdd-…`) with value `-`. Belongs to the Timeline plan (D7).
- **Current stage on screen** = the highest `Stage<N>` name among the visit's encounters (`EncounterDAO.findCurrentStage`).

---

## Findings from the analysis

| # | Finding | Effect | Handled in |
|---|---|---|---|
| F1 | RN seed has `Stage3_Hour4_1 = 746e8cc9-…-2687888cf7f8`; Android uses `…2687888c7f88` in both of its places (seed and `Stage3DataTransformer.kt`). Came in with the 9 Sep "Monorpo changes" commit. | The last Stage 4 card would sync with the wrong encounter type. | Phase 2 |
| F2 | RN stores only the **provider** uuid (as `userUuid`). Android also keeps the **user** uuid as `creatorID`, used on every obs. | Card obs would have no creator. | Phase 3 |
| F3 | The monitor README says production should switch to a 15/30-min `IntervalTrigger`. Android needs a **1-minute scan**, because every visit is at its own point in its schedule. | That note would break card timing. | Phase 7 (doc fix) |
| F4 | The earlier prototype (`backup/bg-service-and-engine-wip`) differs from Android: ISO timestamps, a fake `Stage1Test` encounter type, a count-based Stage 1 limit, no Stage 4, and parity-based "prolonged labour" thresholds that are not in Android's generator. | Reuse its structure, not its rules. | Phase 1 |
| F5 | Android writes the missed obs while **drawing** the list. RN screens may not write data. | Must move to the data layer, triggered when the Timeline loads. | Timeline plan (D7) |
| F6 | Android edge case: if inserting the first Stage 4 card fails, the `DELIVERY_OUTCOME_STAGE3` encounter becomes "latest" (its name contains `stage3`), and the next scan sets decision pending immediately. | Parity question. | D6 |
| F7 | Exact alarms are throttled while the device is idle (Doze). The RN monitor's 1-minute alarm chain survived the 2026-10-01 soak test, but card delay under Doze has not been measured against Android. | Card times could drift. | Phase 7 soak test |
| F8 | RN has no admission or visit creation yet. | The engine can only be exercised with developer-seeded visits until the admission feature exists. | Phase 5 |

---

## Phase 0 — Decisions (docs only)  ☐

"Needs you" = needs the developers (both, where shared code or the DB lifecycle is involved), or the backend.

| # | Question | Proposed decision | Why | Status |
|---|---|---|---|---|
| D1 | Where do the schedule rules live? The engine runs in `core/services`, which may not import a feature. | New pure-TypeScript package `packages/clinical-rules` (no React Native, no DB). Imported by the engine and by the Timeline. | The only place both `core/` and `features/` may import. Matches the earlier prototype. Additive to `packages/*`. | Needs you |
| D2 | Scan cadence | Same as Android: a **1-minute scan**, driven by the monitor's existing AlarmManager chain (`backboneTrigger.ts`, already 1 minute). | Android scans every minute. Exact-time alarms per card would change when cards appear. | Proposed |
| D3 | Where the engine runs | `core/services/cardGeneration/`: the scan and the card writer. Called from the monitor's backbone tick, plus once right after login (catch-up). Single-flight lock, so two triggers never run at once. | Android runs it once per minute from one timer. RN can receive alarm deliveries in both foreground and background. | Proposed |
| D4 | Time format | `yyyy-MM-dd HH:mm:ss` UTC for every card time written or compared. | Android format; string order equals time order; the server expects it. | Proposed |
| D5 | Encounter-type uuid for a card name | Look it up in `tbl_uuid_dictionary` by name, as Android does. The seed file is the single source; fix F1 first. | Parity; one source of uuids. | Proposed |
| D6 | "Latest card" query | Android's exact query (exclude `VISIT_COMPLETE`, `LCG_SOS`, `ENCOUNTER_ADMISSION`), including the F6 edge case. Alternative: only consider stage-card types. | Identical results in every normal flow. Only the failure case differs. | Needs you |
| D7 | Missed-card obs timing | Keep Android's trigger: written when the Timeline loads a card, through the repository (Timeline plan). Alternative: write it when the next card is generated. | Changing the timing changes server data for visits whose Timeline is never opened. | Needs you / backend |
| D8 | New-card alert | Same title, text and sound. Copy `al_1` from Android `res/raw/`. New notification channel with sound (channel sound can't change later, CLAUDE.md tripwire 15). Strings in `en.json` with the same English. Single notification id, as in Android. | Parity | Proposed |
| D9 | Creator (user) uuid | Store `user.uuid` at login under a new secure-storage key `creatorUuid`, cleared on logout. | Android obs carry `creatorID` (F2). Touches `auth.store.ts`, a merge-conflict file, so it goes after the merge. | Needs you |
| D10 | DB access when the alarm fires in a killed process | Engine first checks for a valid session token. If there is none, it stops the alarm chain and touches nothing. Then it opens the DB through the lazy `getDb()` handle. | The DB lifecycle rule says no DB without a session. Agreement §8, "How background services read the DB". | Needs you (both) |
| D11 | Firebase realtime-DB debug logging inside the engine | Drop it; use `logger.debug`. Recorded as a deviation (telemetry only). | No RN Firebase yet. No clinical effect. | Proposed |
| D12 | Pre-sync one minute before a card | Keep the rule, but call a no-op `onCardAlmostDue()` hook until the sync engine exists. | The sync engine is not built. | Proposed |
| D13 | Developer time-scale for testing | A `__DEV__`-only multiplier (for example 1 min = 1 s), so a 15-hour stage can be checked in minutes. Never active in release builds. | Stage 1 is 15 hours. | Proposed |

**Deliverable:** this plan with every decision marked final; ARCHITECTURE_RULES §10 gets the decisions that affect other work (D1, D9, D10). Commit: `docs(mobile): labour card generation plan + Phase 0 decisions`.

## Phase 1 — Schedule rules, pure functions (no DB, nothing calls them)  ☐

- ☐ Card names: parse and format `Stage<s>_Hour<h>_<c>`.
- ☐ Next card name per stage (stages 1–2 per `getNextEncounterTypeName`; Stage 4 per `getNextStage3Encounter`) and "is last card" (`Stage1_Hour15_2`, `Stage2_Hour5_4`, `Stage3_Hour4_1`).
- ☐ Interval of the latest card (30 / 15 / 15·30·60 by Stage 4 hour).
- ☐ `decide(latestName, latestTime, now)` → `create next` | `close at limit` | `pre-sync` | `nothing`, using floor minutes, exactly as Android.
- ☐ UTC time helpers for `yyyy-MM-dd HH:mm:ss`.
- ☐ Tests: each full sequence (30 / 20 / 8 cards and their times), the boundaries (29 vs 30 min, 14 vs 15 min), the pre-sync minute, unparseable names, and Android's unreachable `hour ≥ 21` path, which is documented, not copied.
- Files: new `packages/clinical-rules/` (per D1); modified `apps/mobile/package.json` (workspace dependency).
- Verify: the three checks, plus the package's own tests.

## Phase 2 — Fix the Stage3_Hour4_1 uuid (F1)  ☐

- ☐ Confirm the correct uuid with the backend (encounter type on the server).
- ☐ Fix `core/db/seeds/uuidDictionary.ts`. The seed runs `INSERT … ON CONFLICT DO NOTHING` on the uuid, so check no device has seeded the wrong row. Per the DB commits, seeds are not yet applied on any device.
- Verify: a test comparing every stage-card name and uuid with the Android list (66 rows, 58 unique).

## Phase 3 — Creator uuid in the session (F2, D9)  ☐

- ☐ Save `user.uuid` at login, expose it from the session, and clear it on logout (`runLogoutTeardown` / secure storage).
- Files: `core/services/storage/secure-storage.ts`, `core/session/auth.store.ts` (+ tests).
- Verify: login and logout tests; nothing else reads it yet.

## Phase 4 — Card writer and scan, unwired  ☐

- ☐ `core/services/cardGeneration/queries.ts`: active visits for a provider, latest card (D6), dictionary lookup (D5), read and update `DECISION_PENDING`.
- ☐ `cardWriter.ts`: `createCard(visit, name, { withNormalObs })` (encounter + optional `NORMAL` obs, one transaction), `closeAtLimit(visit)` (only if not already `'true'`; visit `sync 'false'`).
- ☐ `engine.ts`: `scanAll(now)`. Loops the active visits, applies Phase 1's `decide`, writes the new cards together, returns what changed. Single-flight (D3). Re-reads the latest card before writing, so a card is never created twice.
- ☐ Tests with a mocked DB: every decision path, two concurrent `scanAll` calls create one card, the limit is set once.
- Nothing calls `scanAll` yet.

## Phase 5 — Stage start functions, unwired  ☐

- ☐ `startStage1(visit)`: `Stage1_Hour1_1`, no `NORMAL` obs (for the future admission feature, which owns the visit and `DECISION_PENDING = 'false'`).
- ☐ `startStage2(visit)`: `NORMAL` obs + `Stage2_Hour1_1`, decision pending `'false'`, visit unsynced ("End Stage 1").
- ☐ `startStage4(visit)`: `Stage3_Hour1_1`, no `NORMAL` obs, decision pending `'false'`, visit unsynced, `VISIT_RISK = '0'` (for the future delivery form).
- ☐ Developer-only seeding (`__DEV__`): a test patient, visit, provider attribute and `DECISION_PENDING` row, so phases 6–7 can run before admission exists (F8).
- Placement: the core writer from Phase 4; feature-facing wrappers in `features/labour-care-guide/data/`.

## Phase 6 — Switch it on  ☐

- ☐ Monitor backbone tick → `scanAll`, behind the session guard (D10). A catch-up scan runs right after login.
- ☐ New-card alert (D8): channel, `al_1` sound through the config plugin, `en.json` strings, a single notification id. Sound plays only when no call is active, if the API allows it, otherwise documented.
- ☐ Pre-sync hook (D12) and dev time-scale (D13).
- ☐ The monitor's existing behaviour (heartbeat, logout stop, single `onBackgroundEvent`) is unchanged; its tests stay green.
- Verify: unit tests for the wiring. On the device, with the time-scale on: Stage 1, 2 and 4 cards appear at the right points, decision pending is set at each limit, and logout stops generation.

## Phase 7 — Device soak test and docs  ☐

- ☐ Real-time soak on the Galaxy Tab A11, side by side with the Android app on the same tablet. Cover app open, app in background, screen off / Doze, and app killed. Record card delay per stage (F7) and the decision-pending time.
- ☐ Docs:
  - ARCHITECTURE_RULES §11: card engine rules;
  - MOBILE_STACK §2: `core/services/cardGeneration` and `packages/clinical-rules`;
  - monitor README: correct the production-cadence note (F3);
  - new `features/labour-care-guide/README.md`: stage map and status;
  - CLAUDE.md tripwires: "Android `Stage3_*` = UI Stage 4" and "card time is `yyyy-MM-dd HH:mm:ss` UTC".
- ☐ Mark the plan COMPLETE, or list what carries forward.

---

## Deferred / out of scope

| Item | Reason |
|---|---|
| Stage 3 delivery form | Out of scope for now; Phase 5's `startStage4` is the seam it will call. |
| Timeline on real data, card status and the missed obs (D7) | A separate plan. It reads what this plan writes. |
| SOS cards | Separate feature. The schedule already ignores them. |
| Decision-pending UI, "End stage" dialogs, visit completion | Separate features. This plan only sets and resets the flag. |
| Admission (creates the visit and calls `startStage1`) | Separate feature (F8). |
| Real pre-sync | Waits for the sync engine (D12). |
| Risk and alert engines (`PartogramAlertEngine`, `VisitAlertProcessor`) | Not part of card generation. |

## Risks

| Risk | Caught by | Not caught by tests |
|---|---|---|
| Wrong next name, interval or limit | Phase 1 sequence tests against the Android tables | — |
| Duplicate cards from two triggers | Phase 4 concurrency test, single-flight lock | Real alarm timing, so the Phase 7 soak |
| Wrong encounter-type uuid | Phase 2 comparison test | Server acceptance, so confirm with the backend |
| Cards late under Doze or after a kill | — | Phase 7 soak, side by side with Android |
| Engine runs without a session or before the DB exists | D10 guard and its tests | Fresh-process start, so the Phase 7 device check |
| Merge conflict with the sync-module branch | No DB phase before the merge | — |

## Lessons (fill in as you go)

-

## Android reference

Branch `ezazi_sprint_47_whitelabel_master`, commit `28ea6b1` (2026-10-08). Key files:
- `partogram/CardGenerationEngine.java`
- `partogram/utils/Stage3EncounterHelper.kt`
- `partogram/PartogramCounterJob.java`
- `services/firebase_services/CallListenerBackgroundService.java`
- `activities/admission/persistence/AdmissionWriter.kt`
- `activities/visitSummaryActivity/TimelineVisitSummaryActivity.java`
- `activities/visitSummaryActivity/TimelineAdapter.java`
- `stage3/db/DeliveryDetailsRepository.kt`
- `database/dao/{EncounterDAO,ObsDAO,VisitsDAO,VisitAttributeListDAO}.java`
- `database/InteleHealthDatabaseHelper.java` (dictionary seeds)
- `utilities/UuidDictionary.java`
