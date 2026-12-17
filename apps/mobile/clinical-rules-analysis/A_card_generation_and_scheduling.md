# A — Card (encounter) generation, scheduling and per-card field frequency

Android source: `elcg-fhw-mobileapp` branch `ezazi_sprint_47_whitelabel_master`, head **8185b00**.
All paths are relative to `app/src/main/java/org/intelehealth/ezazi/` unless they start with `klivekit/` or `app/`.
Line numbers are from 8185b00. Read-only analysis; nothing was built or run.

Naming used here: **UI Stage 4 = Android `Stage3_*` cards (postpartum)**. UI Stage 3 = the one-time delivery form (`DELIVERY_OUTCOME_STAGE3` encounter). When this document says "Stage 3 (Android)" it means the `Stage3_Hour*` postpartum cards.

---

## 0. Corrections to `apps/mobile/LABOUR_CARD_GENERATION_PLAN.md` (written against 28ea6b1)

| # | Plan says | Actual at 8185b00 | Evidence |
|---|---|---|---|
| C1 | `stage3/db/DeliveryDetailsRepository.kt` (it looks like 0 lines in a line count) | The file is **1803 bytes, not empty**. It uses classic-Mac **CR-only line endings**, so `wc -l` reports 0 lines and some viewers show it as empty/one line. Logic is unchanged: `saveDeliveryDetails` still creates the Stage 4 first card. Read it with `tr '\r' '\n'`. It is the **only** CR-only source file in the tree. | `stage3/db/DeliveryDetailsRepository.kt` lines 16–44 after CR→LF |
| C2 | Stage 4 first card: "`EncounterDAO.createStage3FirstEncounter`, 915; **no** `NORMAL` obs" | `createStage3FirstEncounter` **does write a `NORMAL` obs** (concept `ENCOUNTER_TYPE`, creator = `getCreatorID()`), in a separate step after the encounter insert. The method is not transactional (`beginTransaction` commented out). If the obs insert fails it returns false, but the encounter row stays. | `database/dao/EncounterDAO.java:915-971` (obs at 950-957) |
| C3 | Stage 4: "`DECISION_PENDING → 'false'`, visit unsynced, `VISIT_RISK` upserted to `'0'`" after the card | Order: delivery encounter → delivery obs → `createStage3FirstEncounter` → **`DECISION_PENDING='false'` is written even if the Stage 4 card failed** (it is called before the result is checked) → only if the card succeeded, `VISIT_RISK='0'`. The decision-pending write is a no-op if the value is already `'false'` (guard in `VisitsDAO.updateVisitDecisionPendingFlag`). | `DeliveryDetailsRepository.kt` 29–39 (CR→LF); `database/dao/VisitsDAO.java:646-660` |
| C4 | `DELIVERY_OUTCOME_STAGE3` encounter time = now | Its `encounter_time` is the moment the **delivery form was opened** (`createEncounterDto()` is called in `onCreate`), not the save time. The same `EncounterDTO` (same uuid) is reused on every Save tap. | `stage3/activities/WomenDeliveryDetailsActivity.kt:68, 89-95, 475-486` |
| C5 | Stage 1 first card only from `AdmissionWriter` | **Two paths, chosen by region (product flavour)**. Non-Nepal (`ezaziDefault`): Admission screen → `AdmissionWriter.write` (one transaction, no `NORMAL` obs). **Nepal (`elcgNepal`)**: `PatientDetailActivity` "new visit" button creates the visit, 4 attributes and `Stage1_Hour1_1` directly, **non-transactionally**, no admission encounter, no `NORMAL` obs. | `utilities/AppRegion.java:59-61`; `activities/patientDetailActivity/PatientDetailActivity.java:283-353` (card at 326-341); `activities/admission/persistence/AdmissionWriter.kt:32-52,133-147` |
| C6 | Notification "with the `al_1` sound" | The notification itself has **no custom sound**: `defaultSoundUri` (al_1) is built but never applied to the builder or to channel `CHANNEL_ID_1` (IMPORTANCE_DEFAULT) → the system default notification sound plays. `al_1` is played **separately** through `MediaPlayer`, only when `TelephonyManager.getCallState()==IDLE` (needs the runtime `READ_PHONE_STATE` grant requested at splash; if denied, `SecurityException` is swallowed and al_1 never plays). So on a normal device the user hears **two** sounds. | `partogram/CardGenerationEngine.java:208-219, 354-388` |
| C7 | `PartogramCounterJob` "aligned to the minute" | Not aligned. If the current second is ≤30 the timer starts **immediately** (first `onTick` fires at once, then every 60 s at that same second); otherwise it waits `(61−sec)` s and ticks at second ~1. So scans happen at second 0–31 of each minute. The `CountDownTimer` runs for **30 days** (`2592000000L`) and `onFinish` only logs — after 30 days of uninterrupted service, scanning **stops silently**. It runs on the **main thread** (CountDownTimer's Handler uses the main looper). | `services/firebase_services/CallListenerBackgroundService.java:187-210`; `partogram/PartogramCounterJob.java:23-36` |
| C8 | Missed cards: `TimelineAdapter ~175–260` | Status logic is at **189–292**. Plan omits: (a) the position-0 card may be an **SOS** card, which makes the real latest card "not latest" → it gets a `MISSED_ENCOUNTER` obs immediately if empty (see §4.4); (b) when decision pending is true, the latest card itself is treated as old and gets a `MISSED` obs if empty; (c) the sticky `isNewEncounterCreated` flag changes EDIT vs READ for the latest submitted card. | `activities/visitSummaryActivity/TimelineAdapter.java:189-292` |
| C9 | F6 edge case: "if inserting the first Stage 4 card fails, `DELIVERY_OUTCOME_STAGE3` becomes latest … next scan sets decision pending" | Confirmed, with refinements: (1) `getRequiredIntervalMinutes("DELIVERY_OUTCOME_STAGE3")` returns **0** (split gives 3 parts), `getNextStage3Encounter` returns null → `closeReachToLimitVisit` on the **first** scan. (2) A realistic trigger exists: `uuidInsert()` seeds `tbl_uuid_dictionary` **only on first launch** (`isFirstTimeLaunched`) and `onUpgrade` never re-seeds, so devices upgraded from builds before the `Stage3_*` rows lack them → `createStage3FirstEncounter` fails with "EncounterTypeUuid NOT FOUND". If the `DELIVERY_OUTCOME_STAGE3` row is also missing, `getEncounterTypeNameByUUID` returns "" and the engine does **nothing at all** for that visit (no cards, no decision pending). | `partogram/utils/Stage3EncounterHelper.kt:6-25`; `database/InteleHealthDatabaseHelper.java:225-227, 369, 375-391`; comment in `stage3/postpartum/Stage3DataTransformer.kt:53-57` |
| C10 | "Latest card" query excludes `VISIT_COMPLETE`, `LCG_SOS`, `ENCOUNTER_ADMISSION` | Correct, but it does **not** exclude `DELIVERY_OUTCOME_STAGE3`, `ENCOUNTER_VISIT_NOTE` or any other type. Any non-stage encounter with a later `encounter_time` (e.g. one created by the doctor's web app and pulled by sync) becomes "latest", matches none of the `stage1/2/3` branches, and **card generation stops for that visit indefinitely**. Ties on `encounter_time` (second resolution) are broken arbitrarily by SQLite. | `database/dao/EncounterDAO.java:384-416`; `CardGenerationEngine.java:111-169` |
| C11 | "Stage 1 ends only when the user taps End Stage 1" | True for the move to Stage 2. The "End Stage 1" dialog also offers 5 visit-closing outcomes (refer to other hospital, self discharge, shift to C-section, refer to ICU, mother death); each writes a `VISIT_COMPLETE` encounter + sets `enddate`, which removes the visit from the scan. | `ui/visit/dialog/CompleteVisitOnEndStage1Dialog.java:130-178`; `ui/visit/dialog/VisitCompletionHelper.java:56-69` |
| C12 | Plan treats `TimelineVisitSummaryActivity.createNewEncounter` for Stage 2 as "`NORMAL` obs + `Stage2_Hour1_1`" | Order is **obs first, encounter second**, result ignored, not transactional. `createEncountersToDB` has an `isEncounterAlreadyAvailable(visit,type)` guard: a second "End Stage 1" does **not** create a second `Stage2_Hour1_1`, it runs an UPDATE by the *new* uuid (matches nothing) and returns true — but the `NORMAL` obs is still inserted against a non-existent encounter (orphan obs that will sync). | `activities/visitSummaryActivity/TimelineVisitSummaryActivity.java:1004-1026, 1124-1135`; `EncounterDAO.java:109-123, 151-194` |
| C13 | Plan says pre-sync at `minutes == interval − 1` | Correct, but `syncBackground()` is called **once per visit** that hits that minute (N visits → N sync requests in the same tick). | `CardGenerationEngine.java:124-127, 143-146, 166-168` |
| C14 | Plan's `minutes` computation is one formula | Stage 1/2 and Stage 3 (Android) use **different date helpers with different failure behaviour**: Stage 1/2 → `DateTimeUtils.getMinDiffWithCurrentDate` → on parse failure `parseDate` returns **now** → minutes = 0 → **visit never advances**. Stage 3 → private `convertUtcToMillis` → on parse failure returns **0** (epoch) → diff is huge → **next card immediately every minute until DP**. | `klivekit/src/main/java/org/intelehealth/klivekit/utils/DateTimeUtils.java:72-85,139-144`; `CardGenerationEngine.java:96, 151-155, 401-418` |

Confirmed correct in the plan (no change at 8185b00): card names and counts; intervals 30/15 and Stage 4 15/30/60 keyed on the **latest** card's hour; limits `Stage1_Hour15_2`, `Stage2_Hour5_4`, `Stage3_Hour4_1`; the Stage 4 timeline T0,+15,+30,+45,+60,+90,+120,+180, DP at +240; rolling schedule with no backfill; floor minutes; bulk insert then notification id 100; active-visit query; written card fields (`CardGenerationEngine.createNewEncounter` 221-264 — note: `modified_date` is set inside `createBulkEncountersToDB`, `EncounterDAO.java:211`); `hour >= 21` unreachable; `findCurrentStage` = highest name; F1 (RN seed `Stage3_Hour4_1 = …2687888cf7f8` vs Android `…2687888c7f88`) still true — verified in `apps/mobile/src/core/db/seeds/uuidDictionary.ts:102`; `packages/clinical-rules/` exists in the monorepo but holds only `.turbo` logs (no source).

---

## 1. Eligibility, stage detection, exclusions, limits, transitions

### 1.1 Which visits get scanned (`VisitsDAO.getAllActiveVisitByProviderId`, `database/dao/VisitsDAO.java:580-615`)

```sql
SELECT V.uuid, ... FROM tbl_visit V
LEFT OUTER JOIN tbl_visit_attribute VA ON VA.visit_uuid = V.uuid
WHERE V.uuid NOT IN (SELECT visituuid FROM tbl_encounter WHERE encounter_type_uuid = '<VISIT_COMPLETE bd1fbfaa…>')
  AND V.voided = '0' AND VA.value = '<providerId>' AND (V.enddate IS NULL OR V.enddate = '')
GROUP BY V.uuid ORDER BY V.startdate DESC
```

| Rule | Detail / quirk |
|---|---|
| Provider match | `VA.value = providerId` with **no attribute-type filter**. In practice it matches `VISIT_HOLDER` (written by `AdmissionWriter.kt:78` and `PatientDetailActivity.java:316`). Shift change rewrites `VISIT_HOLDER` (`TimelineVisitSummaryActivity.java:361-392`, `updateVisitTypeAttributeUuid`) so generation **moves to the new holder's device**, with a gap until that device syncs. |
| Visit complete | Any `VISIT_COMPLETE` encounter excludes the visit, **voided or not** (subquery has no `voided` filter). |
| Voided visit | `V.voided = '0'` only (string). Other queries in the app also accept `'false'`/`'FALSE'`. |
| End date | `enddate` NULL or `''`. All completion paths set `enddate` (`VisitCompletionHelper.java:62`). |
| Decision pending | **Not** an exclusion. DP visits are still scanned; they stay at the last card, so the scan only re-runs `closeReachToLimitVisit`, which returns early when DP is already `'true'` (`CardGenerationEngine.java:290-291`). |
| Delivered / referred / C-section / mother death | Excluded only because those flows write `VISIT_COMPLETE` + `enddate`. Delivery ("labour completed") is **not** an exclusion — it starts Stage 4. |
| Not the holder | Visits held by another nurse are never scanned on this device. The web app (doctor) never generates cards. |
| Session | Only `SessionManager.getProviderID()` of the logged-in user (`CardGenerationEngine.java:61`); service stopped at logout (`HomeActivity.java:1648-1651`). |

### 1.2 Per-visit stage detection in the engine

1. Latest card = `EncounterDAO.getEncounterByVisitUUIDLimit1` (`EncounterDAO.java:384-416`): non-voided, type not null/empty, type ∉ {`VISIT_COMPLETE`, `LCG_SOS`, `ENCOUNTER_ADMISSION`}, `ORDER BY encounter_time DESC LIMIT 1`. **String ordering** of `yyyy-MM-dd HH:mm:ss` (works only if every row uses that exact format).
2. Name = `tbl_uuid_dictionary.name` for the type uuid (`EncounterDAO.java:248-261`, `COLLATE NOCASE`). Empty name → visit skipped (`CardGenerationEngine.java:76`). Null `encounter_time` → skipped (72).
3. Branch on `name.toLowerCase().contains("stage1" | "stage2" | "stage3")` in that order (`CardGenerationEngine.java:111, 128, 147`). `DELIVERY_OUTCOME_STAGE3` lower-cases to `…stage3` and falls into the Stage 3 branch (see C9). Anything else → no action.

### 1.3 Current stage shown on screens (different rule!)

`EncounterDAO.findCurrentStage` (`EncounterDAO.java:263-278`): highest `tbl_uuid_dictionary.name` among **all** non-voided encounters of the visit (`ORDER BY U.name DESC LIMIT 1`, binary collation). Works because `Stage3_… > Stage2_… > Stage1_… > LCG_SOS > ENCOUNTER_… > DELIVERY_OUTCOME_STAGE3`. Used by `TimelineVisitSummaryActivity.manageEndStageButtonText` (`:1569-1604`): `stageNo` = 3/2/1/0 by `contains("stage3"/"stage2"/"stage1")`. Note it dereferences the result of `getEncounterByVisitUUIDLimit1` without a null check (`:1570-1571`) → NPE for a visit with no card. Home list uses the same "ORDER BY U.name DESC" trick (`Issues` file query, `builder/PatientQueryBuilder.java`). `PatientsDAO.checkStage` (`database/dao/PatientsDAO.java:733-751`) uses case-sensitive `contains("Stage1"/"Stage2"/"Stage3")`.

### 1.4 Total active window per stage and what happens at the limit

Intervals are counted from the **latest card's own encounter_time**; the limit fires when the last card has been the latest for a full interval.

| Stage (UI) | Android names | Cards | Interval | Last card | DP fires | Nominal total |
|---|---|---|---|---|---|---|
| 1 | `Stage1_Hour1_1 … Stage1_Hour15_2` | 30 | 30 min (`minutes >= 30`) | `Stage1_Hour15_2` (`checkVisitEncounterReachToLimitForStage1`, `CardGenerationEngine.java:390-400`) | `minutes >= 30` after the last card | 29×30 + 30 = **15 h** |
| 2 | `Stage2_Hour1_1 … Stage2_Hour5_4` | 20 | 15 min | `Stage2_Hour5_4` (`checkVisitEncounterReachToLimit`, 275-285) | `minutes >= 15` after last | 19×15 + 15 = **5 h** |
| 3 | `DELIVERY_OUTCOME_STAGE3` (form) | — | — | — | — | — |
| 4 | `Stage3_Hour1_1…1_4, 2_1, 2_2, 3_1, 4_1` | 8 | 15 (hour 1) / 30 (hour 2) / 60 (hours 3–4) (`Stage3EncounterHelper.kt:6-25`) | `Stage3_Hour4_1` (`getNextStage3Encounter` returns null for hour 4, `:64`) | `diffMinutes >= 60` after last | 15·4 + 30·2 + 60·2 = **4 h** |

`questions` file (repo root, line 14) confirms the product rule: "Stage 1 max encounter is 15 and Stage 2 max is 5" (hours), and line 20: "Remove out of time and show alert dialog only, don't close visit" — the old `OUT_OF_TIME` auto-close is commented out in `closeReachToLimitVisit` (`CardGenerationEngine.java:304-319`) and replaced by DP.

At the limit — `closeReachToLimitVisit(visitId)` (`CardGenerationEngine.java:287-303`):
1. If a non-voided `DECISION_PENDING` row with value `'true'` exists → return (`VisitAttributeListDAO.isSameOutcomePendingValueExist`, `database/dao/VisitAttributeListDAO.java:300-311`).
2. `updateVisitAttribute(visit, DECISION_PENDING, 'true')` — **UPDATE only** (`VisitAttributeListDAO.java:246-271`; sets `voided='0'`, `sync='0'`). If the visit has no DP row (older visit, or a pulled visit whose attribute didn't arrive) nothing is written and it retries every minute forever.
3. If updated: visit `sync='false'`, broadcast `VISIT_DECISION_PENDING_ACTION` (Timeline re-runs `initUI`, `TimelineVisitSummaryActivity.java:172-178`).
No card is created after the limit; the visit stays active until the user picks an outcome.

### 1.5 Stage transitions (who writes what)

| Transition | Trigger (UI) | Writes | Source |
|---|---|---|---|
| → Stage 1 (non-Nepal) | Admission screen Save | visit + 4 attributes (`VISIT_DR_SPECIALITY`, `VISIT_HOLDER`=provider, `VISIT_READ_STATUS`='$', `DECISION_PENDING`='false') + `ENCOUNTER_ADMISSION` + its obs + `Stage1_Hour1_1` (time now UTC, provider = record.providerUuid, no `privacynotice_value`, no `NORMAL` obs) — one transaction. Only if no active visit exists; otherwise only the admission encounter is (re)written and **no** Stage 1 card. | `AdmissionWriter.kt:32-52, 74-87, 133-147`; launched from `AdmissionDataActivity.kt:183` |
| → Stage 1 (Nepal) | Patient Detail "new visit" | same visit + 4 attributes + `Stage1_Hour1_1`, **no** admission encounter, non-transactional, errors only logged | `PatientDetailActivity.java:283-353` |
| Stage 1 → Stage 2 | Timeline "End Stage 1" → single-choice "Move to stage 2" → confirm | `NORMAL` obs (new encounter uuid) → `Stage2_Hour1_1` (time now) → `DECISION_PENDING='false'` + visit `sync='false'` (skipped if already 'false') | `TimelineVisitSummaryActivity.java:657-671, 1124-1135, 1374-1394`; `CompleteVisitOnEndStage1Dialog.java:167-178` |
| Stage 1 → closed | same dialog: refer to other hospital / self-discharge / shift to C-section / refer to ICU / mother death | `VISIT_COMPLETE` encounter (time = **now − 2 min**, `EncounterDAO.java:615-650`) + outcome obs + `enddate` + DP 'false' | `CompleteVisitOnEndStage1Dialog.java:130-178`; `ReferTypeHelper.java`; `VisitCompletionHelper.java:56-69, 118-140` |
| Stage 2 → Stage 3 (delivery form) | "End Stage 2" dialog: **Labour completed** checked (with or without Mother deceased) | opens `WomenDeliveryDetailsActivity` (no DB write yet) | `TimelineVisitSummaryActivity.java:672-680, 745-754`; `CompleteVisitOnEnd2StageDialog.java:117-134` |
| Stage 2 → closed | Mother deceased only / refer types (other hospital, self-discharge, C-section, ICU) / free-text other | `VISIT_COMPLETE` + obs (`REFER_TYPE`, `END_2ND_STAGE_OTHER`, mother-deceased obs) + `enddate`; DP 'false'; `cancelStage2_Alarm` (dead alarm, §7) | `CompleteVisitOnEnd2StageDialog.java:117-161`; `TimelineVisitSummaryActivity.java:1363-1372` |
| Stage 3 form → Stage 4 | Delivery form Save | `DELIVERY_OUTCOME_STAGE3` encounter (time = form-open) + obs → `Stage3_Hour1_1` (+ `NORMAL` obs) → DP 'false' → `VISIT_RISK='0'` (only if card ok); then foreground sync | `DeliveryDetailsRepository.kt` 16-44; `EncounterDAO.java:867-888, 915-971`; `WomenDeliveryDetailsActivity.kt:353-366` |
| Stage 4 → closed | "End Stage 3" (postpartum) dialog: woman option and/or newborn option | `VISIT_COMPLETE` + obs (`REFER_TYPE` or `MOTHER_DECEASED`; `NEWBORN_DISCHARGE_TYPE` or `NEONATAL_DEATH`) + `enddate` | `ui/visit/dialog/CompleteVisitOnEnd3StageDialog.kt:50-109` |
| Stage 4 shift | "Shift to postnatal ward" (Labor-ward nurse, stageNo==3, visit active) | reassigns `VISIT_HOLDER` → generation continues on the receiving nurse's device | `TimelineVisitSummaryActivity.java:273-306, 361-392` |

Note: "Labour completed + Mother deceased" goes to the delivery form; `hasMotherDeceased` is passed to `showLabourBottomSheetDialog` but **not forwarded** to the activity (`:745-754`), so Stage 4 cards are generated for a deceased mother until someone closes the visit.

The engine never changes stage by itself. Android's `getNextEncounterTypeName` `hourNumber >= 21 → Stage2` branch (`CardGenerationEngine.java:336-339`) is unreachable because of the 15 h limit.

---

## 2. Exact scheduling

### 2.1 Names and next-name logic

* Stage 1/2: `getNextEncounterTypeName` (`CardGenerationEngine.java:322-352`): parse `stage{s}_hour{h}_{c}` by stripping "stage"/"hour" and splitting on `_` (must be 3 parts; `Integer.parseInt` throws on garbage → uncaught → crash of the scan). Stage 1: c 1→2, else h+1,c=1. Stage ≥2: c<4 → c+1 else h+1,c=1. Output always `"Stage"+s+"_Hour"+h+"_"+c`.
* Stage 3 (Android): `getNextStage3Encounter` (`Stage3EncounterHelper.kt:27-68`): strip `"stage3_"` and `"hour"`, split → must be 2 parts; h1: c<4 → c+1 else (2,1); h2: c<2 → c+1 else (3,1); h3 → (4,1); h4 → null (= close). `toInt()` throws on garbage. Unknown hour (≥5) → falls through `when` and returns `Stage3_Hour{h}_{c}` unchanged (would re-create the same name; unreachable in practice).
* Interval of the latest card: Stage 1 = 30, Stage 2 = 15 (hard-coded in the branches, 112/131); Stage 3 = 15/30/60/60 by **latest** card hour (`Stage3EncounterHelper.kt:19-24`), 0 if unparseable.

### 2.2 The decision per visit per tick

```
minutes = floor((now − latest.encounter_time)/60000)   // TimeUnit.toMinutes truncates toward 0; negative stays negative
if minutes >= interval:  isLast(latest) ? closeReachToLimitVisit : createNewEncounter(next)
elif minutes == interval-1: SyncUtils.syncBackground()   // "pre-sync"
```
Stage 1: `CardGenerationEngine.java:111-127`; Stage 2: 128-146; Stage 3: 147-169 (`diffMinutes = (now − lastMillis)/60000`).

* **Rolling, no backfill.** The new card's `encounter_time` = generation time (`createNewEncounter` 228), so lateness accumulates. A device that was off for 3 h creates **one** card on resume, then continues from it. The card name sequence never skips; it is the *time* that slips. Consequence: a 15 h Stage 1 can take far longer than 15 h of wall-clock, and the "HourN" label is a card counter, not a clock hour.
* **Clock skew:** if `encounter_time` is in the future (card pulled from a device with a fast clock), minutes is negative → nothing until real time catches up.
* **Encounter time format:** written with `DateTimeUtils.getCurrentDateInUTC(AppConstants.UTC_FORMAT)` = `yyyy-MM-dd HH:mm:ss` in UTC (`app/AppConstants.java:63`). `getSimpleDateFormat` builds `new SimpleDateFormat(format)` **without a Locale** (`DateTimeUtils.java:38-43`), and `TimelineVisitSummaryActivity.initUI` calls `Locale.setDefault(appLanguage)` (`:614-621`). For app languages whose CLDR default numbering is not Latin (e.g. `mr`, `bn`, `as`, `ne`) this can emit native digits — **risk to verify on device**; the shared package must always format with ASCII digits.
* Pulled encounters keep the server's `encounter_time` string verbatim (`EncounterDAO.java:70-107`). If the server ever returns another format, Stage 1/2 visits on the receiving device stall (C14) while Stage 4 races. Confirm the server format with the backend.

### 2.3 The timer and service

| Item | Detail | Source |
|---|---|---|
| Service | `CallListenerBackgroundService`, foreground, `foregroundServiceType="dataSync"`, silent ongoing notification | `CallListenerBackgroundService.java:67-89`; `app/src/main/AndroidManifest.xml:325-329` |
| Started | `HomeActivity.requestPermission()` (onStart, after initial sync, etc.) via `startService` when no instance; also from `HomeActivity.onDestroy` | `HomeActivity.java:1694, 1947, 1972-1978, 1991-1998` |
| Stopped | logout (`HomeActivity.java:1648-1651`) | |
| Restart receivers | `RestartServiceReceiver` body is commented out (no-op); `EndCallReceiver` is not registered anywhere (dead) | `RestartServiceReceiver.java:13-19`; `services/EndCallReceiver.java` |
| Timer | `PartogramCounterJob(30 days, 60 s)` → `onTick` → `CardGenerationEngine.scanForNewCardEligibility()` on the **main thread** | `CallListenerBackgroundService.java:187-206`; `PartogramCounterJob.java:23-31` |
| Doze | `CountDownTimer` uses `Handler` uptime → pauses while the CPU sleeps; no wakelock is held → ticks are delayed in deep sleep, and the rolling rule then produces one card on wake | — |
| Concurrency | `encounters`/`observations` are **static** lists reset at each scan (`CardGenerationEngine.java:52-57`); a second concurrent call would corrupt them (only one timer exists, so OK in practice) | |
| Errors | `DAOException` on bulk insert → `RuntimeException` → crashes the app from the main thread (`:176-180`) | |

### 2.4 Insert, notification, UI refresh

* All new cards of the tick are inserted at the end: `createBulkEncountersToDB` (each row its own transaction, `CONFLICT_REPLACE`, `EncounterDAO.java:196-232`), then `insertObsToDb(observations)` (`CardGenerationEngine.java:197-206`). `isInserted` = result of the **obs** insert.
* If inserted: broadcast `NEW_CARD_INTENT_ACTION`, notification "Alert!" / "Time to collect the History data!" (id **100**, channel `CHANNEL_ID_1` "Default Channel", IMPORTANCE_DEFAULT, PRIORITY_HIGH, auto-cancel, tap → `HomeActivity`), `playSound()` (al_1 via `MediaPlayer`, never released), then broadcast `CURRENT_ENC_EDIT_INTENT_ACTION` with `newEncounter=true` (`:182-195, 266-273, 354-388`). One notification per tick regardless of how many visits got cards; no patient name.
* `closeReachToLimitVisit` does **not** notify the user (only a broadcast).
* Timeline also self-refreshes every 60 s for 24 h (`mCountDownTimer`, `TimelineVisitSummaryActivity.java:992-1002, 689-690`), which re-binds the list and therefore re-runs the missed-obs writer (§4).

---

## 3. Field frequency within the schedule (which fields each card shows)

### 3.1 Mechanism

1. `TimelineAdapter.nextIntent` (`TimelineAdapter.java:349-428`) derives `type` and `stage` from the card name and passes them, with `encounterName` and `encounterType` (`NORMAL`/`SOS`), to `PartogramDataCaptureActivity`:
   * Stage 1: `_c == 2` → `HALF_HOUR` (1), else `HOURLY` (0) (`:390-392`).
   * Stage 2: `_1` → `HOURLY`; `_2/_3/_4` → `FIFTEEN_MIN` (2) (`:393-402`).
   * Android Stage 3: `stage = 3`, `type` stays 10 (per-hour typing is commented out, `:368-386`).
   * `LCG_SOS`: `type = HOURLY`, `stage` parsed from the SOS obs value `StageX_HourY_SOSn` (`:357-367`), `encounterType="SOS"`.
2. `PartogramDataCaptureActivity.onCreate` (`partogram/PartogramDataCaptureActivity.java:133-167`): stage 3 → `prepareDataForStage3`; else by type → `prepareDataForHourly` / `prepareDataForHalfHourly` / `prepareDataForFifteenMins`.
3. Field flags live on `ParamInfo` and are set per parameter in `PartogramConstants.getSectionParamInfoMasterMap(stage)` (`partogram/PartogramConstants.java:120-481`; Stage 3 map 483-851). Only sections in `SECTION_LIST` (`:44-52`) are iterated for stages 1–2.
4. Filters:
   * **HOURLY** (`:1016-1059`): NORMAL → `oneHour || halfHour || fifteenMin || eachEncounter || (isFourHourCard && fiveHour)`; SOS → same **without** the four-hour-card condition (all four-hourly fields always).
   * **HALF_HOUR** (`:1061-1099`): only if `stage == 1`: `!fiveHour && (halfHour || eachEncounter)`.
   * **FIFTEEN_MIN** (`:1101-1136`): `fifteenMin || eachEncounter`, plus `fiveHour` if NORMAL and four-hour card.
   * "Five hour" cards (`checkFiveHourField`, `:1158-1167`): **`Stage1_Hour1_1`, `Stage1_Hour5_1`, `Stage1_Hour9_1`, `Stage1_Hour13_1`, `Stage2_Hour2_2`**. Despite the name the Stage 1 set is **every 4 card-hours**.
   * Stage 3 (Android) (`:1267-1328`): **every field on every card**; the "Newborn Monitoring" section is skipped when the newborn is not a live birth (`checkNewbornStatusIsLive`, `:1226-1265`: `BIRTH_TYPE` obs on the `DELIVERY_OUTCOME_STAGE3` encounter equals "LIVE BIRTH"). The per-hour filter is commented out (`:1276-1290, 1311-1316`). `ParamInfo(original)` copy drops the per-frequency flags (`partogram/model/ParamInfo.java:625-629`).

### 3.2 Parameter flags (`PartogramConstants.java`)

| Section | Parameter | Concept | Flag(s) | Lines |
|---|---|---|---|---|
| Supportive care | Companion, Pain relief, Oral fluid, Posture | 5090AAAA…, 9d313f72…, 9d31451b…, 9d3148b1… | `onlyOneHour` | 126-166 |
| Baby | Baseline FHR, FHR deceleration | 9d315400…, 9d31573c… | `halfHour` + `fifteenMin` | 171-189 |
| Baby | Amniotic fluid, Fetal position, Caput, Moulding | 9d3160a6…, 9d316387…, 9d316761…, 9d316823… | `fiveHour` (= four-hourly) | 191-231 |
| Woman | Pulse, Systolic BP, Diastolic BP, Temperature, Urine protein, Urine acetone | 5087…, 5085…, 5086…, 5088…, 9d3168a7…, 968f9bc2… | `fiveHour` | 237-290 |
| Labour progress | Contractions per 10 min, Duration of contractions | 9d316929…, 9d3169af… | `halfHour` + `fifteenMin` | 296-312 |
| Labour progress | Cervix plot [X] | 9d316ab5… | Stage 1: `fiveHour` (options 10…5). **Stage 2: `fifteenMin`, options "Pushing","10"** | 314-329 |
| Labour progress | Descent plot [O] | 9d316d41… | Stage 1: `fiveHour`; Stage 2: `fifteenMin` | 331-345 |
| Medication | Oxytocin, Medicine, IV fluids | 9d316d82…, c38c0c50…, 98c5881f… | `eachEncounter` | 349-389 |
| Shared decision making | Assessment, Plan, Supervisor doctor | 67a050c1…, 162169AA…, 7a9cb7bc… | `eachEncounter` | 402-453 |
| "Action" | Birth Outcome | 23601d71… | none — section not in `SECTION_LIST` → **never shown (dead)** | 465-472 |
| Stage 3 Woman Monitoring | Pulse, Sys/Dia BP, Temperature, Resp. rate, Blood loss, Uterus contracted, Urine passed in 2 h, Hematoma, Ongoing complications, Assessment, Plan | see `Params` 86-97 | `eachEncounter` (others commented) | 495-658 |
| Stage 3 Newborn Monitoring | Grunting, Chest indrawing, Fast breathing, Resp. rate, SpO2, Feet warm, Temperature, Skin colour (cyanosed), Umbilical cord oozing, Suckling & feeding, Ongoing complications, Assessment, Plan | see `Params` 98-110 | `eachEncounter` | 662-849 |

### 3.3 Resulting field-frequency table (NORMAL cards)

Nominal offsets assume no drift: Stage 1 card *k* = T0 + 30k min with k = 2(h−1)+(c−1); Stage 2 k = 4(h−1)+(c−1), T0 + 15k; Stage 4 offsets 0,15,30,45,60,90,120,180.

| Field / section | UI Stage 1 (`Stage1_Hh_c`) | UI Stage 2 (`Stage2_Hh_c`) | UI Stage 4 (`Stage3_Hh_c`) |
|---|---|---|---|
| Supportive care (companion, pain relief, oral fluid, posture) | `_1` cards only → **hourly** (H1_1…H15_1; 15 cards) | `_1` cards only → **hourly** (H1_1…H5_1) | not in Stage 4 map |
| Baseline FHR, FHR deceleration | **every card** (30 min) | **every card** (15 min) | — |
| Contractions /10 min, duration | **every card** (30 min) | **every card** (15 min) | — |
| Amniotic fluid, fetal position, caput, moulding | **H1_1, H5_1, H9_1, H13_1 only** (T0, +4 h, +8 h, +12 h) | **only `Stage2_Hour2_2`** (T0₂ + 75 min) | — |
| Pulse, systolic, diastolic, temperature, urine protein, urine acetone | **H1_1, H5_1, H9_1, H13_1 only** | **only `Stage2_Hour2_2`** | Stage 4 has its own pulse/BP/temp: every card |
| Cervix, descent | **H1_1, H5_1, H9_1, H13_1 only** (vaginal exam, 4-hourly) | **every card** (15 min; cervix options Pushing/10) | — |
| Medication (oxytocin, medicine, IV fluids) | every card | every card | — |
| Shared decision making (assessment, plan, supervisor doctor) | every card | every card | Stage 4 has its own assessment/plan: every card |
| Woman Monitoring (12 params) | — | — | **every card** (all 8) |
| Newborn Monitoring (13 params) | — | — | **every card if live birth**, hidden otherwise |
| Birth Outcome ("Action") | never | never | never |

SOS cards (`LCG_SOS`, Stage 1/2): **all** Stage 1/2 fields including supportive care and all four-hourly fields (HOURLY + non-NORMAL branch). SOS in Stage 4: the Stage 4 form (all fields).

Observations:
* Only the **`Stage2_Hour2_2`** choice is unexplained (75 min into Stage 2, `_2` card); it looks arbitrary/legacy. Confirm with the program team before copying.
* The four-hourly cards are keyed on **card names**, not elapsed time, so with drift "H5_1" can be well after T0+4 h.
* The first card of Stage 2 (`Stage2_Hour1_1`) does **not** get four-hourly fields.
* A Stage 1 visit that reached Stage 2 early never has a VE in Stage 2 other than the 15-min cervix/descent fields.
* `questions` lines 17-19: "Medicine will be activate in each encounter… Shared decision making in each encounter" — matches `eachEncounter`.

---

## 4. Missed cards, editability window, status

### 4.1 Timeline list

`fetchAllEncountersFromVisitForTimelineScreen` (`TimelineVisitSummaryActivity.java:1158-1191`): `getEncountersByVisitUUID` (`EncounterDAO.java:354-382`: non-voided, excludes `VISIT_COMPLETE` and `ENCOUNTER_ADMISSION`, **includes `LCG_SOS`**, `ORDER BY encounter_time`), removes `DELIVERY_OUTCOME_STAGE3`, reverses (newest first). Per card: name, `Type` (`ObsDAO.getEncounterType`: `NORMAL` unless the `ENCOUNTER_TYPE` or `SOS_STAGE_HOUR` obs resolves to SOS, `database/dao/ObsDAO.java:770-788`; `EncounterTypeResolver.kt:7-23`).

### 4.2 Status and access mode (`TimelineAdapter.onBindViewHolder`, 108-303)

| Card | Condition | Mode / status |
|---|---|---|
| position 0 (newest, **any type incl. SOS**) | `!isDecisionPending` | **WRITE**, "pending" text (both `isNewEncounterCreated` branches identical, 189-211) |
| position 0 or older | otherwise | `ObsDAO.checkObsAndCreateMissedObs` (`ObsDAO.java:544-592`): no obs other than `ENCOUNTER_TYPE`/`SOS_STAGE_HOUR` → **insert `MISSED_ENCOUNTER` obs (`35c3afdd…`, value "-", creator = viewer's creatorID, `sync='false'`, no `created_date`) → MISSED**; else MISSED if any row is the missed concept, else SUBMITTED (the loop keeps the **last row's** verdict, order-dependent) |
| any card with real obs (`checkObsAddedOrNt`, `ObsDAO.java:594-617`) | position 0, `!isNewEncounterCreated`, `!isDecisionPending` | **EDIT** (update) |
| " | otherwise | **READ** (view only) |
| any | `VISIT_COMPLETE` present | not clickable (289-292) |
| any | viewer is not the visit holder | click listener removed (302) |

Editability window = **from card creation until the next card (or DP) appears**: 30 min (Stage 1), 15 min (Stage 2), 15/30/60 min (Stage 4); there is no grace period. Product rule in `questions:18`: "Edit mode should be active until next encounter".

### 4.3 Missed-card semantics

* "Missed" is not computed by the engine; it is a side-effect of **displaying** the Timeline (every bind, every 60 s refresh). Visits whose Timeline is never opened never get missed obs. Any viewer (even read-only) writes them, with their own creator id.
* Saving an empty form writes no obs (empty check commented out, `PartogramDataCaptureActivity.java:703-705`) → the card is "pending" and later MISSED.
* Saving after the card was superseded is **not blocked** (no "still latest?" check in `saveObs`, `:420-842`). If the Timeline already inserted the MISSED obs, both rows exist and sync; status depends on row order.
* `checkObsAddedOrNt` leaks its cursor when returning SUBMITTED (`ObsDAO.java:613`).

### 4.4 Edge cases

* **SOS makes the regular card "missed".** An SOS encounter has `encounter_time = now` (`TimelineVisitSummaryActivity.java:1508-1515`) so it becomes position 0. The real current card drops to position 1 and, if still empty, gets a `MISSED_ENCOUNTER` obs on the next bind — even though its window has not ended. The schedule itself is unaffected (SOS excluded from "latest card").
* **Decision pending marks the last card missed** if it was not filled (it is no longer position-0-writable).
* **Sticky `isNewEncounterCreated`**: once the engine broadcasts a new card while the Timeline is open (`:180-189`), the flag stays true for the activity's lifetime; a card the nurse then submits is shown READ instead of EDIT until the activity is recreated.
* `visitTimeOutReceiver` calls `initUI()` but not `manageVisibilityOfPendingFlag()` (`:172-178`), so the adapter's `isDecisionPending` can stay stale until `onResume`.

---

## 5. Alert engines vs card generation (brief)

* `PartogramAlertEngine` is not timer-driven. It computes a per-obs alert letter stored in `obs.comment` **at save time** (`PartogramDataCaptureActivity.java:894-911` → `getAlertNameUpdated` / `getStage3AlertName`).
* `VisitAlertProcessor.processVisitsInBackground` (`activities/homeActivity/VisitAlertProcessor.kt:16-80`, via `VisitAlertBridge.kt:11-24`) runs after each save (`PartogramDataCaptureActivity.java:769, 798`) and on Home; it writes `VISIT_RISK` (upsert). Cervix scoring is skipped once `Stage3_Hour1_1` exists (`EncounterDAO.isStage3Started`, `:1005-1021`) — note it checks only the **first** Stage 4 type uuid. The delivery save resets `VISIT_RISK='0'`.
* Card generation never triggers alert computation and alert scores never influence the schedule.
* Prolonged-labour dialog (`TimelineVisitSummaryActivity.calculateStageDurationsAndShowDialog`, `:1193-1272`): shown on Timeline `onCreate` only; duration = first→last card time of the stage (not "now"); Stage 1 ≥12 h (parity 0) / ≥10 h (parity >0); Stage 2 ≥3 h / ≥2 h; parity parsed only if the stored value contains a comma; skipped once a Stage 3 card exists. This time rule belongs with the alert rules (appendix C, §2.1).

---

## 6. Non-code folders (repo root)

| File | Relevant content |
|---|---|
| `questions` | L8-9: "If second stage encounter reach to max limit than what the action should we take" (open question, now answered by DP). L14: "Stage 1 max encounter is 15 and Stage 2 max is 5". L16: "After edit mode deactivated on next encounter generate allow user to show previous encounter history" (→ READ mode). L17-19: medicine and SDM in each encounter; "Edit mode should be active until next encounter". L20: "Remove out of time and show alert dialog only, don't close visit" (→ DP replaced `OUT_OF_TIME`). L2/L10: any nurse at the location may update/close other nurses' visits. |
| `Issues` | L2: SOS means "the user will enter data whenever she or he misses or wants to enter parameters" — i.e. SOS is the catch-up/extra card. L16-18: "Outcome Pending" list split by Stage 1/Stage 2. L20-30: outcome-pending SQL derives stage via `ORDER BY U.name DESC` and contains a **hard-coded provider uuid** (do not copy). |
| `Pending Tasks` | 2024 UI items (outcome-pending view redesign) — nothing on scheduling. |
| `Sprint Changes`, `Release Note` | 2023 UI/offline notes; "Date added in timeline screen with each encounter". Nothing on scheduling. |
| `TestAccount` | Not opened (likely credentials; not needed). |
| `docs/` | White-label docs; nothing on cards. |

---

## 7. Bugs, dead code, duplications, and what a shared package should do

### 7.1 Bugs / risks to fix (or consciously preserve)

1. **Latest-card query is a deny-list** (C10). Fix: pick the latest encounter whose type is one of the 58 stage-card uuids. Preserve-or-fix decision needed for the DELIVERY_OUTCOME / failed-first-card case (C9).
2. **Parse-failure asymmetry** (C14): stage 1/2 stall, stage 4 races. Fix: one parser; on failure, report an error and do nothing.
3. **Silent dictionary misses**: `createNewEncounter` silently skips when the name has no uuid (`CardGenerationEngine.java:224-225`); the seed only runs on first launch (C9). Fix: static name↔uuid table in code (the shared package) — no runtime dictionary lookup for card types.
4. **Decision pending needs an existing attribute row** (UPDATE only). Fix: upsert.
5. **Non-atomic stage starts** (Nepal Stage 1, Stage 2 obs-before-encounter, Stage 4 card after delivery). Fix: one transaction per stage start.
6. **Double Save on the delivery form** can create two `Stage3_Hour1_1` cards (the DTO and uuid are reused for the delivery encounter, but `createStage3FirstEncounter` creates a fresh card each time, with no "already started" guard). `isStage3Started` exists but is not used here.
7. **Mother deceased + labour completed** still starts Stage 4 cards (§1.5).
8. **SOS → regular card marked missed** (§4.4) and **DP → last card marked missed**.
9. **Missed obs written by the view** (any viewer, any time) — move to the data layer / engine.
10. **Timer**: 30-day `CountDownTimer` ends silently; main-thread DB work; crash on `DAOException`; `Doze` pauses ticks; not minute-aligned.
11. **Multi-device**: the same provider logged in on two devices generates duplicate cards; on pull, `createEncounters` keeps the local one and drops the pulled one of the same (visit, type) (`EncounterDAO.java:86-100`), so devices diverge silently.
12. **Clock/locale**: format without a Locale (possible non-ASCII digits); `encounter_time` second resolution with arbitrary tie-breaking.
13. **One notification for N visits**, no patient context; DP reached has no notification at all.
14. `manageEndStageButtonText` NPE when a visit has no card; `checkObsAddedOrNt` cursor leak; `MediaPlayer` never released; `insertDeliveryOutcomeStage3` omits `privacynotice_value` and `modified_date`; `AdmissionWriter` Stage 1 card omits `privacynotice_value`.
15. `VisitsDAO.updateVisitDecisionPendingFlag(visit, value)` guards on `"false"` regardless of `value` (`VisitsDAO.java:648`) — wrong if ever called with `"true"`.
16. Stage 4 print/web column labels say `0, +15m, +30m, +45m, +1h 15m, +1h 45m, +2h 45m, +3h 45m` (`stage3/postpartum/Stage3DataTransformer.kt:49-51`, mirrors web `stage3.component.ts COL_OFFSETS`) but the generator produces `0, +15, +30, +45, +60, +90, +120, +180`. Labels ≠ schedule; the shared package should own one offsets table for both.

### 7.2 Dead / legacy code (do not port)

* `utilities/NotificationReceiver.java` — the old alarm-based generator with switch tables of names; nothing schedules it: `triggerAlarm_Stage1_every30mins` builds a `PendingIntent` but never calls `AlarmManager` (`TimelineVisitSummaryActivity.java:1317-1335`); `cancelStage2_Alarm` cancels an alarm that is never set (`:1137-1145`). Both parse digits of the visit uuid (`substring(2,7)` / `(0,5)`) and could throw for a uuid with few digits.
* `TimelineVisitSummaryActivity.createNewEncounter` duplicates `CardGenerationEngine.createNewEncounter`.
* `RestartServiceReceiver` (no-op), `EndCallReceiver` (unregistered).
* Commented `OUT_OF_TIME` close (`CardGenerationEngine.java:304-319`) — still read for legacy visits by `checkForOutOfTime` (`TimelineVisitSummaryActivity.java:756-777`).
* "Action / Birth Outcome" param (§3.2); Stage 4 per-hour field typing (commented).
* `CardGenerationEngine` Firebase RTDB logging on every scan (`:100-107, 235-240`).

### 7.3 Hard-coded duplications

| Value | Places |
|---|---|
| Stage card name → uuid | `InteleHealthDatabaseHelper.java:265-344` (seed); `UuidDictionary.STAGE1_HOUR1_1`/`STAGE3_HOUR1_1` (`:149, 151`); literal uuids in `TimelineAdapter.java:116, 120`; `Stage3DataTransformer.kt:58-67` (8 Stage 3 uuids); RN `uuidDictionary.ts` (F1 mismatch) |
| Card names | `"Stage1_Hour1_1"` in `AdmissionWriter.kt:23`, `PatientDetailActivity.java:332`; `"Stage2_Hour1_1"` in `TimelineVisitSummaryActivity.java:1128`; `"Stage3_Hour1_1"` in `WomenDeliveryDetailsActivity.kt:93`; four-hourly list in `PartogramDataCaptureActivity.java:1160-1164`; `NotificationReceiver` tables |
| Limits | Stage 1 (15,2) and Stage 2 (5,4) in two near-identical functions (`CardGenerationEngine.java:275-285, 390-400`); `15`/`5` hours again in `EpartogramDataTransformer.kt:375-411`; Stage 4 in `Stage3EncounterHelper.kt` |
| Intervals | literals 30/29, 15/14 in the engine; Stage 4 in the helper; `ValidateStage3Fields.kt:17-19` comment; web/print offsets (7.1 #16) |
| Name parsing | engine (2×), `Stage3EncounterHelper` (2×), `collectEmergencyData`, `TimelineAdapter.nextIntent`, `EpartogramDataTransformer` regex (`:121-122`), `checkStage`, `findCurrentStage` |

### 7.4 What a clean shared design can offer (proposals)

* **One `CardSchedule` table** (name, uuid, stage, hour, sub-index, nominal offset, interval-after, isLast, fieldGroups) for all 58 cards — the single source for generator, timeline, data-capture field selection, ePartogram/print columns, and both apps (RN + web). Tests compare it with the Android seed.
* **Pure functions with an injected clock**: `parseCardName`, `nextCard(name)`, `intervalAfter(name)`, `decide(latest, now) → create|closeAtLimit|preSync|none`, `fieldsForCard(name, encounterType, {liveBirth})`, `cardStatus(card, latestCardId, hasObs, decisionPending, visitComplete)`.
* **Deterministic "next card due at"** = `latest.time + intervalAfter(latest)` and **"decision pending at"** — lets the UI show countdowns and lets a scheduler set an exact alarm instead of polling (keep the 1-minute scan as a fallback for parity).
* **Explicit policy switches** for every deliberate Android quirk (rolling vs fixed schedule; latest-card allow-list vs deny-list; missed-on-view vs missed-on-generation; SOS position handling), defaulting to Android behaviour so parity is the default and deviations are visible.
* **Card-type allow-list + static uuid map** removes dictionary dependence; **ASCII UTC formatter** removes locale risk; **one parser** with explicit error results.
* **Idempotent stage starts** (`startStage1/2/4` check "already started" and run in one transaction).
* Rule that **only the visit holder's device generates**; the web app must only read the schedule.
