# F. Stage 1, Stage 2 and Stage 4 card generation: line-by-line check of the Android code

> **Checked:** 2026-10-14 · Android `elcg-fhw-mobileapp` @ `ezazi_sprint_47_whitelabel_master`, commit **`8185b00`** (unchanged since 2026-10-13). Every statement below was read directly in the source. Nothing was built or run.
>
> Paths are relative to `app/src/main/java/org/intelehealth/ezazi/`. "Stage 4" means the new app's postpartum stage; Android names its cards `Stage3_*`.

Each stage section has the same parts: **how it starts**, **how the next card is made**, **end of the stage**, **card timeline**, **what is fine**, and **gaps**. Rules shared by all three stages come first so they are not repeated.

---

## 0. Shared logic (all three stages)

### 0.1 The timer

| Step | What the code does | Source |
|---|---|---|
| Start | Home screen starts the foreground service `CallListenerBackgroundService` if it is not running | `activities/homeActivity/HomeActivity.java:1972-1976` (also `onDestroy` 1991-1997) |
| Timer | The service's `onStartCommand` calls `startCounterJob()`. This creates a `PartogramCounterJob`, a `CountDownTimer` of **30 days** that ticks every **60 s**. If the current second is ≤ 30 it starts at once; otherwise it waits until the next minute | `services/firebase_services/CallListenerBackgroundService.java:68-89, 189-205` |
| Each tick | `onTick` → `CardGenerationEngine.scanForNewCardEligibility()` | `partogram/PartogramCounterJob.java:23-31` |
| Stop | Logout stops the service; `onDestroy` cancels the timer | `HomeActivity.java:1648-1651`; service `:49-57` |
| Restart | The service returns `START_NOT_STICKY`, so Android does **not** restart it if it is killed | service `:172` |

### 0.2 One scan (every minute)

`partogram/CardGenerationEngine.java:55-188`

1. **Find active visits** of the logged-in provider (`VisitsDAO.getAllActiveVisitByProviderId`, `database/dao/VisitsDAO.java:580-615`). A visit is active when:
   - it has no `VISIT_COMPLETE` encounter (voided or not);
   - `voided = '0'`;
   - `enddate` is empty;
   - **any** visit attribute value equals the provider uuid (in practice `VISIT_HOLDER`). So only the visit holder's phone creates cards.
2. **Find the latest card** of the visit (`EncounterDAO.getEncounterByVisitUUIDLimit1`, `database/dao/EncounterDAO.java:384-416`):
   - the newest non-voided encounter, **excluding only** `VISIT_COMPLETE`, `LCG_SOS` and `ENCOUNTER_ADMISSION`;
   - sorted by `encounter_time` as **text** (`ORDER BY encounter_time DESC LIMIT 1`).
3. **Read its name** from `tbl_uuid_dictionary` (`EncounterDAO.java:248-261`). If the name is empty or the time is null, the visit is skipped (`CardGenerationEngine.java:72, 76`).
4. **Choose the stage branch** by text match on the lower-case name, in this order: contains `stage1` → Stage 1 rules; `stage2` → Stage 2 rules; `stage3` → Stage 4 rules (`:111, 128, 147`).
5. **Create new cards.** `createNewEncounter` does not write at once; it adds the card and its obs to a list (`:221-264`). After all visits are checked, the list is saved (`insertEncounters`, `:197-206`).
6. **Alert the nurse** if anything was saved (`:182-187`, `:266-273`, `:354-388`):
   - one notification for the whole scan, id `100`, channel `CHANNEL_ID_1`, title "Alert!", text "Time to collect the History data!";
   - the `al_1` file is played by `MediaPlayer` when no phone call is active. The notification itself uses the channel's **default** sound (the `al_1` sound uri is built but never applied);
   - broadcasts so the Timeline refreshes.

### 0.3 What a generated card writes

`CardGenerationEngine.createNewEncounter` (`:221-264`):

| Table | Values |
|---|---|
| `tbl_encounter` | new random `uuid`; `visituuid`; `encounter_time` = now, UTC, `yyyy-MM-dd HH:mm:ss` (`app/AppConstants.java:63`); `provider_uuid` = logged-in provider; `encounter_type_uuid` = dictionary uuid of the next card name; `sync = false`; `voided = 0`; `privacynotice_value = 'true'`; `modified_date` = now (`EncounterDAO.java:196-232`) |
| `tbl_obs` | concept `ENCOUNTER_TYPE` (`d1fb190a-9ebb-448f-8d61-dfeeb20fd931`), value `NORMAL`, `creator` and `creatoruuid` = the **user** uuid (`getCreatorID`), `created_date` = now UTC (`database/dao/ObsDAO.java:756-767`) |

If the next card name is not in the dictionary, `createNewEncounter` silently does nothing (`:224-225`).

### 0.4 Decision Pending (end of every stage)

`closeReachToLimitVisit` (`CardGenerationEngine.java:287-303`):
1. If a non-voided `DECISION_PENDING` row with value `'true'` already exists → stop (`VisitAttributeListDAO.java:300-311`).
2. **Update** (not insert) the `DECISION_PENDING` attribute to `'true'` (`VisitAttributeListDAO.java:246-275`).
3. If a row was updated: set visit `sync = 'false'` and send a broadcast to refresh the Timeline.

No new card is created after this, and the nurse gets **no** notification. The visit stays active until the nurse chooses an outcome. The old "close the visit as out of time" code is commented out (`:304-319`).

### 0.5 Time difference

| Stages | Formula | If the time cannot be read |
|---|---|---|
| 1 and 2 | `DateTimeUtils.getMinDiffWithCurrentDate` = whole minutes between the card time (read as UTC) and now, rounded down (`klivekit/.../DateTimeUtils.java:139-144`) | `parseDate` returns **now** (`:72-80`), so the difference is 0 and the visit **never moves on** |
| 4 | `(now − cardTime) / 60000`, rounded down, with its own UTC parser `convertUtcToMillis` (`CardGenerationEngine.java:151-155, 401-418`) | returns **0** (1 January 1970), so the difference is huge and a **new card is made every minute** until Decision Pending |

### 0.6 The card name dictionary

Card names and uuids come from `tbl_uuid_dictionary`. It is filled only inside `onCreate` of the database helper, and only when `isFirstTimeLaunched()` is true (`database/InteleHealthDatabaseHelper.java:225-227, 369`). `onUpgrade` never adds rows (`:375-391`). A phone that was upgraded from an older build can therefore be missing newer card names (for example the `Stage3_*` rows).

---

## 1. Stage 1

### 1.1 How Stage 1 starts (the first card `Stage1_Hour1_1`)

Two paths, chosen by the region (`utilities/AppRegion.java`, `collectsAdmissionDataAtRegistration()` = Nepal):

| Region | Where | What is written | Source |
|---|---|---|---|
| eZAZI (India, default) | Admission screen → Save → `AdmissionWriter.write` | **One transaction**: visit (start date = now UTC) + 4 visit attributes (`VISIT_DR_SPECIALITY`, `VISIT_HOLDER` = provider, `VISIT_READ_STATUS` = `$`, `DECISION_PENDING` = `false`) + `ENCOUNTER_ADMISSION` encounter and its obs + `Stage1_Hour1_1` (time = now, provider = provider). **No `NORMAL` obs and no `privacynotice_value`** on this first card. If the patient already has an open visit, only the admission data is written and **no** new Stage 1 card is created. If `Stage1_Hour1_1` is missing from the dictionary, the insert fails and the whole admission is rolled back. | `activities/admission/persistence/AdmissionWriter.kt:32-52, 74-87, 133-147`; called from `AdmissionDataActivity.kt:183`; `EncounterDAO.createEncountersToDB` `:151-194` |
| eLCG (Nepal) | Patient Detail → "new visit" button | Visit + the same 4 attributes + `Stage1_Hour1_1`, written **one by one, not in a transaction**. Errors are only logged. **No admission encounter, no `NORMAL` obs.** This screen has no "already has an open visit" check (`refreshVisitState` returns early for Nepal). | `activities/patientDetailActivity/PatientDetailActivity.java:283-353, 443-449` |

The Stage 1 clock starts from the **moment of admission** (the time the first card is written). It does not start from the "active labour diagnosed" time entered on the form.

### 1.2 How the next card is made

`CardGenerationEngine.java:111-127`:

```
if minutes ≥ 30:
    if latest == Stage1_Hour15_2  → Decision Pending            (:114-115, limit check :390-400)
    else                          → create next card            (:118-121)
else if minutes == 29             → background sync ("pre-sync") (:124-127)
```

Next name (`getNextEncounterTypeName`, `:322-352`): card `_1` → `_2` of the same hour; card `_2` → `_1` of the next hour. The code has a branch "hour ≥ 21 → Stage 2", but it can never run because Stage 1 stops at hour 15.

### 1.3 End of Stage 1

- **Limit:** after `Stage1_Hour15_2` has been the latest card for 30 minutes → Decision Pending (section 0.4).
- **The engine never moves the visit to Stage 2 by itself.** The nurse ends Stage 1 from the Timeline "End Stage 1" button (any time, before or after the limit). The dialog offers "Move to Stage 2" or a closing outcome (referral, self-discharge, C-section, ICU, mother death), which writes `VISIT_COMPLETE` (`ui/visit/dialog/CompleteVisitOnEndStage1Dialog.java`).

### 1.4 Card timeline (no delays)

| Card | Minutes after `Stage1_Hour1_1` | Pre-sync at |
|---|---|---|
| `Stage1_Hour1_1` | 0 | +29 |
| `Stage1_Hour1_2` | 30 | +59 |
| `Stage1_Hour2_1` | 60 | +89 |
| … `Stage1_Hour{h}_{c}` | 30 × (2(h−1) + (c−1)) | card time + 29 |
| `Stage1_Hour15_2` (last, 30th) | 870 (14 h 30 min) | +899 |
| **Decision Pending** | **900 (15 h)** | |

### 1.5 What is fine (keep)

- 30 cards, 30 minutes apart, 15 hours in total, then Decision Pending.
- The first card is created together with the visit; later cards are created by the timer.
- Stage 1 ends only by a nurse action.
- Each new card counts from the previous card's real time (no backfill: after a long gap only one card is made).

### 1.6 Gaps (Stage 1)

| # | Gap | Source |
|---|---|---|
| S1-1 | The first card has no `NORMAL` obs, unlike every later card. Harmless today (a card without this obs is treated as normal), but it differs from the generated cards. | `AdmissionWriter.kt:133-147` |
| S1-2 | The Nepal start path is not a transaction and has no open-visit check. A failure can leave a visit without its first card (and then no cards at all, because the scan finds no "latest card"). | `PatientDetailActivity.java:283-353` |
| S1-3 | A visit with no `DECISION_PENDING` row never gets the flag (update only). | `VisitAttributeListDAO.java:246-275` |
| S1-4 | If the latest card time cannot be read, the visit stops getting cards, with no error. | `DateTimeUtils.java:72-80` |

---

## 2. Stage 2

### 2.1 How Stage 2 starts (the first card `Stage2_Hour1_1`)

Timeline → "End Stage 1" → "Move to Stage 2" → confirm (`activities/visitSummaryActivity/TimelineVisitSummaryActivity.java:656-669, 1123-1135`):

1. A new encounter uuid is chosen, and **the `NORMAL` obs is saved first** (`ObsDAO.createEncounterType`, `ObsDAO.java:730-744`).
2. Then `Stage2_Hour1_1` is created with that uuid: time = now, provider = logged-in provider (`TimelineVisitSummaryActivity.java:1003-1026`). The result is not checked.
3. Decision Pending is reset to `'false'` and the visit is set to unsynced, unless it is already `'false'` (`:1374-1394`).

`EncounterDAO.createEncountersToDB` (`:151-194`) has a guard: if the visit already has a `Stage2_Hour1_1`, it runs an UPDATE by the **new** uuid (matches no row) and returns true. So a second tap does not create a second card, but the `NORMAL` obs from step 1 is still saved, against an encounter that does not exist.

### 2.2 How the next card is made

`CardGenerationEngine.java:128-146`:

```
if minutes ≥ 15:
    if latest == Stage2_Hour5_4   → Decision Pending            (:133-134, limit check :275-285)
    else                          → create next card            (:137-140)
else if minutes == 14             → background sync ("pre-sync") (:143-146)
```

Next name (`:341-348`): cards `_1` → `_2` → `_3` → `_4` in the same hour, then `_1` of the next hour.

### 2.3 End of Stage 2

- **Limit:** after `Stage2_Hour5_4` has been the latest card for 15 minutes → Decision Pending.
- **The nurse ends Stage 2** from "End Stage 2" (`TimelineVisitSummaryActivity.java:671-679`, `ui/visit/dialog/CompleteVisitOnEnd2StageDialog.java`):
  - "Labour completed" opens the delivery form (`showLabourBottomSheetDialog`, `:745-754`). **Nothing is written at this point.**
  - Other outcomes (referral, C-section, mother deceased only, other) write `VISIT_COMPLETE` and close the visit.
- **Until the delivery form is saved, the latest card is still a Stage 2 card.** If the nurse leaves the form or it takes long, Stage 2 cards keep coming, or Decision Pending is set at the limit.

### 2.4 Card timeline (no delays)

| Card | Minutes after `Stage2_Hour1_1` | Pre-sync at |
|---|---|---|
| `Stage2_Hour1_1` | 0 | +14 |
| `Stage2_Hour1_2` | 15 | +29 |
| `Stage2_Hour1_3` | 30 | +44 |
| `Stage2_Hour1_4` | 45 | +59 |
| `Stage2_Hour2_1` | 60 | +74 |
| … `Stage2_Hour{h}_{c}` | 15 × (4(h−1) + (c−1)) | card time + 14 |
| `Stage2_Hour5_4` (last, 20th) | 285 (4 h 45 min) | +299 |
| **Decision Pending** | **300 (5 h)** | |

### 2.5 What is fine (keep)

- 20 cards, 15 minutes apart, 5 hours in total, then Decision Pending.
- Stage 2 starts only from "End Stage 1", and Decision Pending is reset at that moment.
- The `NORMAL` obs on the first Stage 2 card (the same as generated cards).

### 2.6 Gaps (Stage 2)

| # | Gap | Source |
|---|---|---|
| S2-1 | The obs is saved before the card, and the card result is not checked. If the card fails (for example, a missing dictionary row), an orphan obs remains and the visit stays in Stage 1. | `TimelineVisitSummaryActivity.java:1123-1135` |
| S2-2 | A second "End Stage 1" saves a second orphan `NORMAL` obs. | `EncounterDAO.java:151-171` |
| S2-3 | Stage 2 cards continue while the delivery form is open, and if the form is cancelled. | `TimelineVisitSummaryActivity.java:745-754` |
| S2-4 | The same Decision Pending and time-parsing gaps as Stage 1 (S1-3, S1-4). | |

---

## 3. Stage 4 (postpartum, Android `Stage3_*`)

### 3.1 How Stage 4 starts (the first card `Stage3_Hour1_1`)

The delivery form (`stage3/activities/WomenDeliveryDetailsActivity.kt`) → Save → `DeliveryDetailsViewModel.saveDelivery` (background) → `DeliveryDetailsRepository.saveDeliveryDetails`. That file has old Mac line endings, so it looks empty in a line count; read it with `tr '\r' '\n'`.

| Step | What happens | Source |
|---|---|---|
| 0 | The `DELIVERY_OUTCOME_STAGE3` encounter object is built **when the form opens** (`onCreate`). Its time is the form-open time, and the same uuid is reused for every Save tap. | `WomenDeliveryDetailsActivity.kt:69, 475-486` |
| 1 | Insert the delivery encounter (`CONFLICT_REPLACE`). If it fails → stop. | repository line 18; `EncounterDAO.java:867-888` |
| 2 | Insert the delivery obs. If it fails → stop. | repository line 25 |
| 3 | `createStage3FirstEncounter`: insert `Stage3_Hour1_1` (time = now, provider = logged-in provider, `privacynotice_value = 'true'`), then its **`NORMAL` obs**. Not one transaction (`beginTransaction` is commented out). Returns false if the dictionary has no `Stage3_Hour1_1`. | repository line 29; `EncounterDAO.java:915-971` |
| 4 | Reset Decision Pending to `'false'` and set the visit unsynced. **This runs even when step 3 failed.** | repository line 32; `VisitsDAO.java:646-660` |
| 5 | Only if step 3 succeeded: `VISIT_RISK = '0'` (upsert). | repository line 39 |
| 6 | On success: toast, foreground sync, close the form. On failure: "failed to save" toast; the nurse can tap Save again. | `WomenDeliveryDetailsActivity.kt:349-363` |

The Stage 4 clock starts when the form is **saved**, not at the delivery time entered in the form.

### 3.2 How the next card is made

`CardGenerationEngine.java:147-169` with `partogram/utils/Stage3EncounterHelper.kt`:

```
gap = getRequiredIntervalMinutes(latest)       // by the latest card's hour: 1 → 15, 2 → 30, 3 or 4 → 60   (helper :6-25)
if minutes ≥ gap:
    next = getNextStage3Encounter(latest)      // (helper :27-68)
    next == null (latest is Hour4_1) → Decision Pending
    else                             → create next card
else if minutes == gap − 1          → background sync ("pre-sync")
```

Next name: hour 1 cards `_1` → `_4`, then `Hour2_1`; hour 2 cards `_1` → `_2`, then `Hour3_1`; `Hour3_1` → `Hour4_1`; `Hour4_1` → none (end).

### 3.3 End of Stage 4

- **Limit:** after `Stage3_Hour4_1` has been the latest card for 60 minutes → Decision Pending.
- **The nurse closes the visit** from "End Stage 3" (Android label) with mother and/or newborn outcomes, which writes `VISIT_COMPLETE` (`ui/visit/dialog/CompleteVisitOnEnd3StageDialog.kt`).

### 3.4 Card timeline (no delays)

| Card | Minutes after `Stage3_Hour1_1` | Gap after this card | Pre-sync at |
|---|---|---|---|
| `Stage3_Hour1_1` | 0 | 15 | +14 |
| `Stage3_Hour1_2` | 15 | 15 | +29 |
| `Stage3_Hour1_3` | 30 | 15 | +44 |
| `Stage3_Hour1_4` | 45 | 15 | +59 |
| `Stage3_Hour2_1` | 60 | 30 | +89 |
| `Stage3_Hour2_2` | 90 | 30 | +119 |
| `Stage3_Hour3_1` | 120 | 60 | +179 |
| `Stage3_Hour4_1` (last, 8th) | 180 | 60 | +239 |
| **Decision Pending** | **240 (4 h)** | | |

The postpartum print labels its columns `0, +15m, +30m, +45m, +1h 15m, +1h 45m, +2h 45m, +3h 45m` (`stage3/postpartum/Stage3DataTransformer.kt:49-51`). These do **not** match the times above.

### 3.5 What is fine (keep)

- 8 cards; gaps of 15/30/60 minutes chosen by the latest card's hour; 4 hours in total, then Decision Pending.
- The first card is created only after the delivery form is saved.
- Card uuids: Android `Stage3_Hour4_1` = `746e8cc9-e8e8-4055-87a2-2687888c7f88` (`InteleHealthDatabaseHelper.java:344`).

### 3.6 Gaps (Stage 4)

| # | Gap | Source |
|---|---|---|
| S4-1 | Decision Pending is reset even when the first card failed. On the next scan the latest encounter is `DELIVERY_OUTCOME_STAGE3`; its name contains `stage3`, its gap is 0 and it has no "next" card, so Decision Pending is set **at once**. | repository lines 29-37; helper `:6-25, 27-36` |
| S4-2 | A realistic cause of S4-1: phones upgraded from an older build may not have the `Stage3_*` dictionary rows (section 0.6). | `InteleHealthDatabaseHelper.java:225-227` |
| S4-3 | Not atomic. If the card's obs fails, the card stays, the save reports failure, and a second Save can create a **second** `Stage3_Hour1_1` and duplicate delivery obs. | `EncounterDAO.java:915-971`; activity `:85-96` |
| S4-4 | The delivery encounter time is the form-open time, not the save time or the delivery time. If the form is opened and saved within the same second, the "latest card" between the delivery encounter and `Stage3_Hour1_1` is decided by chance. | activity `:475-486` |
| S4-5 | A bad card time creates a new card every minute (section 0.5). | `CardGenerationEngine.java:401-418` |
| S4-6 | "Labour completed + mother deceased" still opens the delivery form, and Stage 4 cards start. | `TimelineVisitSummaryActivity.java:745-754` (the flag is not passed on) |
| S4-7 | **The RN seed has the wrong uuid** for `Stage3_Hour4_1`: `…2687888cf7f8` instead of Android's `…2687888c7f88`. | `apps/mobile/src/core/db/seeds/uuidDictionary.ts:102` |
| S4-8 | Postpartum print column labels do not match the card times (section 3.4). | `Stage3DataTransformer.kt:49-51` |

---

## 4. Shared gaps (all stages)

| # | Gap | Effect | Source |
|---|---|---|---|
| G-1 | "Latest card" excludes only 3 types. Any other encounter that is newer (delivery form, visit note, a type pulled from the server) becomes "latest". If its name has no `stage1/2/3`, nothing happens. | Card creation stops for that visit, with no error | `EncounterDAO.java:384-416`; `CardGenerationEngine.java:111-169` |
| G-2 | Times are compared as text. This works only if every row uses `yyyy-MM-dd HH:mm:ss`. A row in another format (for example ISO with `T`) is always treated as newest. | Wrong "latest card" | `EncounterDAO.java:388` |
| G-3 | Missing dictionary rows make card creation silently do nothing. | No card, no error | `CardGenerationEngine.java:224-225`; section 0.6 |
| G-4 | One notification for all visits, with no patient name; no notification for Decision Pending. | The nurse cannot tell which patient | `:182-187, 287-303` |
| G-5 | `onStartCommand` restarts the 1-minute timer each time it runs; the service is not restarted after being killed (`START_NOT_STICKY`); the timer ends after 30 days; scans run on the main thread; a database error crashes the app (`RuntimeException`). | Missed or delayed cards (Android only; RN uses an alarm chain) | service `:89, 172, 189-205`; engine `:176-180` |
| G-6 | `VisitsDAO.updateVisitDecisionPendingFlag(visit, value)` skips when the current value is `'false'`, whatever `value` is passed. It is only ever called with `'false'` today. | Latent bug | `VisitsDAO.java:646-660` |
| G-7 | The "visit holder" check matches **any** visit attribute equal to the provider uuid, not only `VISIT_HOLDER`. | Latent | `VisitsDAO.java:586-588` |

---

## 5a. Each Android step → existing RN DB method (reuse) or new code

Re-checked 2026-10-14 against Android `8185b00` (unchanged) and RN `development_master` `c596957` (Arpan's DB layer). Every write runs inside one `transact((tx) => …, getDb())`, card before obs (DB_CONVENTIONS §2).

### Shared scan (every minute, all stages)

| Android step | Reuse (RN, `core/db/…`) | New |
|---|---|---|
| Active visits of the logged-in provider (`VisitsDAO.getAllActiveVisitByProviderId`) | `repositories/visit.findActiveVisitsByProvider(providerId, on)`. Differs from Android in two ways: only `VISIT_HOLDER` counts, and a voided `VISIT_COMPLETE` is ignored | — |
| Latest card (`getEncounterByVisitUUIDLimit1`) | `repositories/encounter.findLatestClinicalByVisit(visitUuid, on)`, the same 3-type exclusion as Android | Decision D1: also keep only card types (`STAGE_TYPES`) |
| Card name from uuid | `constants/encounter.encounterTypeName(uuid)` | — |
| Next card name → uuid | — | Reverse lookup of `ENCOUNTER_TYPE_NAMES` (Arpan's file) |
| Minutes, gap, next name, last card, pre-sync minute | — | **Package**: `decide(latestName, latestTime, now)` |
| Write the card (`createBulkEncountersToDB`, no dedupe) | `core/db/card.writeCard` → `repositories/encounter.insertCard` (the shared local writer: the uuid it is given, marked for sync, never deduped) + `uuid.newUuid()` + `utils/datetime.utcIsoTimestamp()` | Check before writing that the card does not exist yet (`encounter.findUuidByVisitAndType`, as `cardGeneration/scan.ts` does). `encounter.upsert` does not look a card up either: it writes the uuid it is given |
| `NORMAL` obs on the card | `repositories/obs.insertEncounterType({ encounterUuid, value: 'NORMAL', creator, creatorUuid }, on)` | Creator = **user** uuid, which the session does not store yet (question A2) |
| Decision Pending already `'true'`? | `repositories/visitAttribute.findValue(visitUuid, DECISION_PENDING, on)` | — |
| Set Decision Pending `'true'` | `visitAttribute.updateValue` (update only, as in Android) **or** `visitAttribute.upsertLocal` (also creates a missing row; fixes S1-3) | Decision |
| Visit `sync = false` | `repositories/visit.markDirty(visitUuid, on)`. **Required**: attribute writes flip only the attribute's flag, and the push sends attributes only for dirty visits | — |
| Pre-sync | — | Hook only; the sync engine is not built |
| Notification and `al_1` sound | — | Monitor service (app side) |
| 1-minute timer | `core/services/monitor` alarm chain (already 1 minute) | Call the scan on each tick, behind the session check |
<!-- 2026-12-22: rows replaced after the 2026-12-18 development_master merge (ADR-0008 decision 7: upsert writes the uuid it is given, insertManyReplacing removed, cards go through writeCard -> encounter.insertCard). Original text kept for reference:
| Write the card (`createBulkEncountersToDB`, no dedupe) | `repositories/encounter.insertManyReplacing(rows, on)` + `uuid.newUuid()` + `utils/datetime.utcIsoTimestamp()` | Check before writing that the card does not exist yet (`encounter.existsByVisitAndType`). Do **not** use `encounter.upsert`: it would move an existing card's time |
-->

### Stage starts

| Stage | Android writes | Reuse, in this order inside one `transact` | New |
|---|---|---|---|
| 1 | Visit + 4 attributes + admission encounter and obs + `Stage1_Hour1_1` | `visit.create` → `visitAttribute.insertLocal` ×4 → `encounter.insertAdmission` → `obs.writeAdmissionValues` → card via `writeCard` (`encounter.insertCard`) (Android: no `NORMAL` obs) | The admission feature. One path for India and Nepal (DB_CONVENTIONS §3: no region branch) |
| 2 | `NORMAL` obs, then `Stage2_Hour1_1`; Decision Pending `'false'`; visit unsynced | `encounter.existsByVisitAndType` (stop if started) → card → `obs.insertEncounterType` (card **before** obs) → `visitAttribute.upsertLocal(DECISION_PENDING, 'false')` → `visit.markDirty` | "End Stage 1" action |
| 4 | Delivery encounter and obs → `Stage3_Hour1_1` and `NORMAL` obs → Decision Pending `'false'` → `VISIT_RISK = '0'` | `encounter.isStage3Started` (stop if started) → `encounter.insertDeliveryOutcomeStage3` → `obs.insertMany` (delivery obs) → card → `obs.insertEncounterType` → `visitAttribute.upsertLocal` ×2 → `visit.markDirty`. All or nothing, which fixes S4-1 and S4-3 | Delivery form feature. 15 delivery concepts are missing from `constants/obs.ts` (question A3) |
<!-- 2026-12-22: rows replaced after the 2026-12-18 development_master merge (ADR-0008 decision 7: upsert writes the uuid it is given, insertManyReplacing removed, cards go through writeCard -> encounter.insertCard). Original text kept for reference:
| 1 | Visit + 4 attributes + admission encounter and obs + `Stage1_Hour1_1` | `visit.create` → `visitAttribute.insertLocal` ×4 → `encounter.insertAdmission` → `obs.writeAdmissionValues` → card via `encounter.insertManyReplacing` (Android: no `NORMAL` obs) | The admission feature. One path for India and Nepal (DB_CONVENTIONS §3: no region branch) |
-->

## 5. What this means for `@ezazi/clinical-rules`

| Rule to put in the package | Stage 1 | Stage 2 | Stage 4 |
|---|---|---|---|
| Card names (in order) | `Stage1_Hour{1..15}_{1,2}` | `Stage2_Hour{1..5}_{1..4}` | `Stage3_Hour1_{1..4}`, `Hour2_{1,2}`, `Hour3_1`, `Hour4_1` |
| Gap after a card | 30 | 15 | 15 / 15 / 15 / 15 / 30 / 30 / 60 / 60 |
| Pre-sync minute | gap − 1 | gap − 1 | gap − 1 |
| Last card | `Stage1_Hour15_2` | `Stage2_Hour5_4` | `Stage3_Hour4_1` |
| After the last card | Decision Pending | Decision Pending | Decision Pending |
| First card written by | admission (or Nepal "new visit") | "End Stage 1" | delivery form save |
| First card has `NORMAL` obs | **no** | yes | yes |
| Minutes rounding | round down | round down | round down |
| Schedule | rolling, no backfill | rolling, no backfill | rolling, no backfill |

One decision function covers all three stages:

```
decide(latestCardName, latestCardTime, now) →
    createNext(nextName) | decisionPending | preSync | nothing | error(reason)
```

Proposed fixes (each needs team agreement; see the main report, Item 1):
- an allow-list of the 58 card types for "latest card" (G-1);
- a static name → uuid table in the package (G-3, S4-2, S4-7);
- one time parser that returns an error instead of a wrong time (S1-4, S4-5);
- atomic, repeat-safe stage starts (S1-2, S2-1, S2-2, S4-1, S4-3);
- an upsert for Decision Pending (S1-3).
