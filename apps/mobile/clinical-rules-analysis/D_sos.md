# D — SOS (emergency / out-of-cycle) encounter rules — legacy Android analysis

Source: `elcg-fhw-mobileapp` @ `ezazi_sprint_47_whitelabel_master` head `8185b00` (shallow clone, read-only).
Paths below are relative to `app/src/main/java/org/intelehealth/ezazi/` unless they start with `res/` or are repo-root files.

Terminology: Android "Stage 3" in code = **postpartum monitoring** (the new app's **Stage 4**). The one-time
"delivery form" (`stage3/activities/WomenDeliveryDetailsActivity`) sits between Stage 2 and Stage-3 cards and is the new app's "Stage 3".

Clinical intent (only product note found): repo-root `Issues:3` (29 Sep 2023) — *"SOS means, the user will enter data, whenever she or he misses or wants to enter parameters. Emergency word is not good term, we can use 'SOS'."*  So SOS = **an extra, out-of-schedule observation card raised on demand**, not an emergency escalation. No SOS notes in `questions`, `Pending Tasks`, `Sprint Changes`, `Release Note` or `docs/`.

---

## 1. When the SOS action is available

| Aspect | Rule | Citation |
|---|---|---|
| Where | Only one button, `btnSOS` ("SOS", style `Theme.EZazi.Button.Emergency`), in the Timeline bottom bar. Not on the data-capture screen, not on the delivery form. | `res/layout/timeline_bottom_action_view.xml:67-78` (included only by `res/layout/content_timeline_ezazi.xml`); bound `activities/visitSummaryActivity/TimelineVisitSummaryActivity.java:597` |
| Tap behaviour | Vibrates 1000 ms, then confirmation dialog: title "SOS Data Entry!", body "Are you sure to capture the  data now?", positive "Yes". Positive → `collectEmergencyData()`. | `TimelineVisitSummaryActivity.java:232-242`, `497-503`; strings `res/values/strings_ezazi.xml:17`, `res/values/strings.xml:978` |
| Visit completed | Hidden (`GONE`) once a VISIT_COMPLETE encounter exists. | `TimelineVisitSummaryActivity.java:1665-1693` (1691) via `manageEndStageButtonText` 1599 |
| Permission | Disabled when the logged-in provider is not the visit's assigned nurse (`checkLoggedInUserAccessVisit` = visit attribute value == providerId). | `TimelineVisitSummaryActivity.java:1590-1596`; `database/dao/VisitsDAO.java:630-645`; flag computed async at `TimelineVisitSummaryActivity.java:633-636` (race: defaults to `true` until the executor finishes) |
| Stages | Stage 1, Stage 2, Stage 3(postpartum). Also in the gap after "End Stage 2 → labour" but before the delivery form is saved (SOS is then labelled with the last Stage 2 card's hour). | derived from `collectEmergencyData` 1440-1468 (uses the latest *regular* card's name) |
| Decision pending | **Not blocked.** Button stays visible/enabled; but see §6 B2 — the created card is immediately non-writable and marked MISSED. | no check in `showEmergencyDialog`/`collectEmergencyData`; adapter gate `TimelineAdapter.java:189,201` |
| Silent no-op | If there is no regular card, or the latest regular encounter's name lacks `stage`/`hour` or doesn't split into 3 parts (e.g. `DELIVERY_OUTCOME_STAGE3` being the latest), the method returns silently — no toast. | `TimelineVisitSummaryActivity.java:1441-1468` |
| Count / frequency limit | **None.** No max per hour/stage, no cool-down, no "previous SOS still pending" check, no internet requirement (works offline). | `collectEmergencyData` 1440-1544 |
| Region gating | None (video button is region-gated, SOS is not). | `TimelineVisitSummaryActivity.java:598-599` |

---

## 2. Exactly what an SOS writes

`TimelineVisitSummaryActivity.collectEmergencyData()` — `TimelineVisitSummaryActivity.java:1440-1544`.

### 2.1 Reference card ("current stage/hour")
`encounterDAO.getEncounterByVisitUUIDLimit1(visitUuid)` = latest non-voided encounter **excluding** `ENCOUNTER_VISIT_COMPLETE`, `LCG_SOS`, `ENCOUNTER_ADMISSION`, null/empty type, `ORDER BY encounter_time DESC LIMIT 1` (`database/dao/EncounterDAO.java:384-415`). **Not** excluded: `DELIVERY_OUTCOME_STAGE3` (see §6).
Its type name (`tbl_uuid_dictionary`) e.g. `Stage1_Hour3_2` is lower-cased, `stage`/`hour` stripped, split on `_` → `X = parts[0]`, `Y = parts[1]` (card index ignored). `1450-1465`.

### 2.2 SOS index `n`
1. `lastSos = getSosEncounterByVisitUUIDLimit1(visit)` — latest non-voided `LCG_SOS` encounter by `encounter_time DESC` (`EncounterDAO.java:790-820`; note missing space `"= ?" + "ORDER BY"` at 795-796 — harmless in SQLite).
2. `getLatestSosObsByEncounterUuid(lastSos.uuid)` → value of its `SOS_STAGE_HOUR` obs (last row wins) (`database/dao/ObsDAO.java:1296-1308`).
3. If value contains stage/hour/sos and parses to `[lastStage,lastHour,lastSos]` **and** `lastStage==X && lastHour==Y` → `n = lastSos + 1`; otherwise `n = 1`. `NumberFormatException` swallowed → `n=1`. (`TimelineVisitSummaryActivity.java:1469-1503`)
   ⇒ numbering **resets to 1 for every new (stage, regular-hour) pair**, and is derived from the DB, so it survives app restarts / re-installs (if the obs was synced/pulled).
4. Label: `"Stage" + X + "_Hour" + Y + "_SOS" + n` (`1505`). Examples: `Stage1_Hour3_SOS1`, `Stage2_Hour1_SOS2`, postpartum `Stage3_Hour2_SOS1` (postpartum keeps the Android `Stage3_` prefix; hours 1-4 per `Stage3_HourH_C` card names, `database/InteleHealthDatabaseHelper.java:333-344`).

`Y` is the **nominal card hour** of the latest regular card, not wall-clock elapsed time. Stage 1 has two cards/hour (`_1` hourly, `_2` half-hour), Stage 2 four (`_1` hourly, `_2.._4` 15-min), postpartum 4/2/1/1 (`partogram/CardGenerationEngine.java:301-329`, `partogram/utils/Stage3EncounterHelper.kt:6-68`). SOS numbering continues across sub-cards of the same hour.

### 2.3 Encounter row (`EncounterDAO.createSosEncountersToDB`, `EncounterDAO.java:822-865`)
| column | value |
|---|---|
| uuid | new random UUID |
| visituuid | from reference card |
| encounter_type_uuid | `LCG_SOS` = `6ce3e2eb-35d4-4aa2-aa77-6d1d3b3f524a` (`utilities/UuidDictionary.java:145`; dictionary seed `InteleHealthDatabaseHelper.java:328`; comment says server encounter_type_id 160) |
| encounter_time | `DateTimeUtils.getCurrentDateInUTC("yyyy-MM-dd HH:mm:ss")` — UTC, **second resolution** (`app/AppConstants.java:63`) |
| provider_uuid | **copied from the reference card** (`encounterDTO.getProvideruuid()`), *not* the logged-in provider (regular cards use `sessionManager.getProviderID()` — `CardGenerationEngine.java:229`). |
| voided, privacynotice_value | copied from reference card |
| sync | `false`; `modified_date` = now UTC |
| insert mode | plain `insertWithOnConflict(REPLACE)` — no "already exists for this type" de-dup (the generic path explicitly skips de-dup for LCG_SOS too: `EncounterDAO.java:86-103`) |

### 2.4 Obs (`ObsDAO.insertObs`, `ObsDAO.java:117-152`)
Exactly **one** obs: concept `SOS_STAGE_HOUR` = `2c3fb8df-b844-4e4c-8852-40917a98eef8` (`UuidDictionary.java:147`), value = the label, creator/creatoruuid = `sessionManager.getCreatorID()`, created_date = now UTC, voided 0, sync "false". `insertObs` ignores the DTO uuid and generates a new one.
**No `ENCOUNTER_TYPE` obs** is written for SOS (the `createEncounterType(..., "SOS", ...)` call is commented out at `1540`). Regular cards get `ENCOUNTER_TYPE = "NORMAL"` (`CardGenerationEngine.java:243`, `TimelineVisitSummaryActivity.java:1127`, `EncounterDAO.java:954`).
Type resolution: `ObsDAO.getEncounterType` reads ENCOUNTER_TYPE **or** SOS_STAGE_HOUR and passes it to `EncounterTypeResolver` → `SOS` if value == "SOS" (legacy) or contains `_SOS` (`activities/visitSummaryActivity/EncounterTypeResolver.kt:7-23`, `ObsDAO.java:770-789`).

### 2.5 What it does NOT do
- Encounter + obs are **not in one transaction** (two separate DAO calls, `1519` and `1532`). A `DAOException` is rethrown as `RuntimeException` → app crash (`1534-1538`).
- No `VisitsDAO.updateVisitSync(visit,"false")`, no `syncBackground()/syncForeground()` — the unsynced encounter/obs are picked up by the next periodic sync (`EncounterDAO.unsyncedEncounters` 280-325) or when the card is saved.
- No change to DECISION_PENDING, VISIT_RISK, alarms, notifications, sound.
- Refreshes the timeline (`1543`).

### 2.6 Legacy design (commented out, `TimelineVisitSummaryActivity.java:506-524`)
Older builds created a **regular-type** encounter for the *next hour* (`Stage{s}_Hour{h+1}_1`) plus `ENCOUNTER_TYPE="SOS"` obs. `EncounterTypeResolver` keeps `"SOS"` for backward compatibility (`EncounterTypeResolver.kt:12-15`). Such legacy rows would be treated as regular cards by the schedule. Only relevant if old data is migrated.

---

## 3. SOS card content, validation, editability, display

### 3.1 Opening the card (`activities/visitSummaryActivity/TimelineAdapter.java:349-428`)
For `encounterTypeUuid == LCG_SOS`: `type = HOURLY`, `encounterType = "SOS"`, `stage = int(obsValue.split("_")[0].replace("Stage",""))` (`357-367`). Extras passed to `PartogramDataCaptureActivity`: encounterUuid, `type`, `stage`, `encounterName` (= `"LCG_SOS"`), `encounterType`, access mode.

### 3.2 Field set (`partogram/PartogramDataCaptureActivity.java`)
- **Stage 1 / Stage 2 SOS** → `prepareDataForHourly()` (`1016-1056`). Because `encounterType != "normal"`, the `else if` branch (`1034-1040`) adds every param flagged onlyOneHour **or** halfHour **or** fifteenMin **or** eachEncounter **or fiveHour, unconditionally**. ⇒ SOS = **the entire stage form (all six sections of `PartogramConstants.SECTION_LIST`, `partogram/PartogramConstants.java:43-51`)**, a superset of any regular card:
  - Regular Stage 1 `_1` card: one-hour + half-hour + 15-min + each-encounter, plus five-hour fields only on `Stage1_Hour1_1/Hour5_1/Hour9_1/Hour13_1` (`checkFiveHourField` 1158-1167).
  - Regular Stage 1 `_2` card: half-hour + each-encounter, never five-hour (`prepareDataForHalfHourly` 1058-1093).
  - Regular Stage 2 `_1`: hourly set (five-hour only if name in list — none of the Stage 2 `_1` names are); `_2.._4`: 15-min + each-encounter (+ five-hour on `Stage2_Hour2_2` only) (`1096-1135`).
  - SOS Stage 1 vs Stage 2 differ only through the master map: Cervix Plot / Descent Plot are flagged fifteen-min in Stage 2 and five-hour in Stage 1 (`PartogramConstants.java:~315-345`) — irrelevant for SOS since all flags are included. Param flags: Companion/Pain relief/Oral fluid/Posture = one-hour; Baseline FHR, FHR deceleration, Contractions/10 min, Duration = half-hour+15-min; Amniotic fluid, Fetal position, Caput, Moulding, Pulse, Systolic/Diastolic BP, Temperature, Urine protein, Urine acetone = five-hour; Oxytocin, Medicine, IV fluid, Assessment, Plan, Supervisor Doctor = each-encounter (`PartogramConstants.java:125-452`).
- **Postpartum (Android Stage 3) SOS** → `prepareDataForStage3()` (`1267-1330`) ignores `type`/`encounterType`: **identical to any regular postpartum card** (full `getStage3SectionMap()`, Newborn Monitoring section hidden unless birth outcome = LIVE BIRTH, `checkNewbornStatusIsLive` 1225-1265).
- `PartogramQueryListingAdapter` has no SOS-specific branch (no SOS references in `partogram/adapter/**`).

### 3.3 Validation
Same as a regular card of that stage — no SOS-specific rules, no mandatory-field difference:
- Postpartum: `ValidateStage3Fields.validatePostpartumMonitoringFromParams` (`PartogramDataCaptureActivity.java:422-438`).
- All: oxytocin/IV/medicine JSON validity, Baseline FHR, contraction duration; pulse/BP/temperature ranges only when stage != 3 (`711-733`).
- Obs comment (alert colour) from `PartogramAlertEngine.getAlertNameUpdated` (stage 1/2) or `getStage3AlertName` (stage 3) (`893-907`) — SOS readings carry R/Y alerts exactly like regular readings.
On save: obs inserted/updated, `updateEncounterSync(false)`, risk recomputed and written to `VISIT_RISK`, visit sync=false, marked read, `syncForeground`, `finish()` (`735-786`).

### 3.4 Timeline (`TimelineAdapter.java`)
- List = all non-voided encounters except VISIT_COMPLETE/ADMISSION (`EncounterDAO.getEncountersByVisitUUID` 354-382) — **SOS included**; DELIVERY_OUTCOME_STAGE3 removed; `ORDER BY encounter_time` then reversed → newest first (`TimelineVisitSummaryActivity.java:1166-1182`). SOS sits chronologically among regular cards (ties at same second → undefined order).
- Text: SOS uses its own strings — pending "Tap here to capture the SOS observations", missed "You have missed the collection of SOS observations", submitted "You have submitted an SOS observation data" (`TimelineAdapter.java:440-450`; `res/values/strings_ezazi.xml:24-26`). Status line uses the generic pending/missed/submitted labels. **No stage/hour/SOS-number label** is shown; the stage header chip appears only on the first card of each stage (`115-129`).
- **Writability is positional**: only `position == 0` (newest encounter, regular *or* SOS) is WRITE/EDIT, and only when `!isDecisionPending` (`189-211`, `275-283`). Every other card is evaluated by `checkObsAndCreateMissedObs`, which **inserts a `MISSED_ENCOUNTER` obs** if the card has no obs other than ENCOUNTER_TYPE/SOS_STAGE_HOUR (`ObsDAO.java:544-592`).
- Edit window of a submitted SOS: editable (pencil) while it is the newest encounter, decision is not pending and no new-card broadcast happened in this session (`isNewEncounterCreated`, `255-287`); closes as soon as the next regular card (or another SOS) is created; all cards locked once visit complete (`289-292`).

### 3.5 Labour Care Guide (e-partogram, Stage 1-2)
`activities/epartogramActivity/EpartogramDataTransformer.kt`:
- SOS stage/hour resolved from its `SOS_STAGE_HOUR` obs with regex `Stage(\d+)_Hour(\d+)_SOS(\d+)`; `n` is discarded (`122`, `556-583`).
- Sub-columns allocated chronologically per (stage,hour) from one shared counter, so an SOS **widens its hour** (adds a column) rather than overwriting (`584-620`, `allocateSubColumns`); min 2 sub-cols/hour stage 1, 4 stage 2 (`126-127`, `466-470`). Grid 15 h stage 1, 5 h stage 2 (`366-367`).
- `sosEncounterUUIDs` emitted for styling (`362-383`); first **non-SOS** encounter per hour drives the Initials row (`434-446`).
- Postpartum SOS (`Stage3_…`) excluded from the LCG via `isPartogramStage()` (`141-155`) but count for `hasStage3Data` (`607-610`).
- Print: `print/LcgSheetRenderer.kt:399-433` draws a red bold "SOS" under the time cell of SOS columns (`sosSet` 1481-1484). Sample data `print/LcgSampleVisit.kt:64`.
- Online view = server Angular app `…/intelehealth/index.html#/epartogram/{visitUuid}` (`EpartogramViewActivity.java:64,140`); the transformer comments say it mirrors `epartogram.component.ts readStageData` (`nextSubColPerHour`, SOS parsing). The HTML asset for the offline view is not in this clone.

### 3.6 Postpartum report (Android Stage 3 = new Stage 4)
`stage3/postpartum/Stage3DataTransformer.kt`:
- Fetches Stage3 hourly types + `LCG_SOS` encounters whose `SOS_STAGE_HOUR` LIKE `Stage3\_%` (escaped) (`345-375`).
- 8 nominal columns `0 min, +15m, +30m, +45m, +1h 15m, +1h 45m, +2h 45m, +3h 45m` (`49-51`), each bound to its own encounter **type** (not order); each SOS **inserted as an extra column "SOS"** after the last column whose time ≤ SOS time (`buildColumns` 259-283); `colIsSos` emitted (`313`).
- Print `print/Stage3SheetRenderer.kt:41-45,121-130,537-543`: SOS header filled `#D32F2F`, white text, label "SOS" + time; `Stage3SheetGeometry.kt:26-28` (column count grows by one per SOS).
- Online: `…#/dashboard/stage3/{visitUuid}` (`ViewPostPartumReportActivity.kt:46-49,281`).

---

## 4. Effects of an SOS on the rest of the system

| Area | Effect | Citation |
|---|---|---|
| Regular schedule | **None on cadence.** `CardGenerationEngine.scanForNewCardEligibility` (every 60 s, `services/firebase_services/CallListenerBackgroundService.java:194`) uses the same "latest card" query that excludes `LCG_SOS`, so the 30/15/15-30-60 min timers keep counting from the last regular card. | `partogram/CardGenerationEngine.java:69-169`; `EncounterDAO.java:384-415` |
| Regular card status | **Side effect:** raising an SOS moves the current regular card to position 1 → if it was not yet filled it is immediately and permanently marked MISSED (obs written); if filled, it loses its edit window. Symmetrically, an unfilled SOS becomes MISSED when the next regular card (or SOS) arrives. | `TimelineAdapter.java:189-247`; `ObsDAO.java:544-592` |
| Decision pending | Not set/cleared by SOS. Limits (Stage1_Hour15_2, Stage2_Hour5_4, Stage3_Hour4_1 +60 min) evaluate regular cards only. | `CardGenerationEngine.java:114,133,157-161,274-300,370-380` |
| Prolonged-labour warning | SOS excluded (stage lists built from type names containing Stage1/Stage2). | `TimelineVisitSummaryActivity.java:1193-1272`; `database/dao/PatientsDAO.java:733-750` |
| Risk score (`VISIT_RISK`) | SOS obs **included**: `getLatestObsByVisitAndConcepts` takes latest obs per risk concept across stage-1/2 encounters + SOS whose obs LIKE `Stage1_%`/`Stage2_%` (or Stage3 + `Stage3_%` SOS once postpartum started), ordered by encounter_time DESC → a newer SOS reading supersedes earlier regular readings. Recomputed on SOS save. | `ObsDAO.java:1374-1468`; `activities/homeActivity/VisitAlertProcessor.kt:16-80`; `PartogramDataCaptureActivity.java:760-786` |
| Prescription screen | Same query → latest Plan/Assessment/Medicine may come from an SOS. | `ui/prescription/data/PrescriptionRepository.kt:272,306` |
| Home list | `latestEncounterId` subquery **includes SOS**; if that encounter has no obs → `obsExistsFlag` + `visibilityOrder = 4` (pending, sorted top). | `builder/PatientQueryBuilder.java:100-103,270-273`; `ui/visit/VisitQueryResultBinder.java:76-82` |
| Current stage label | Max of type names (`ORDER BY U.name DESC`); `LCG_SOS` never wins over `Stage…`. | `PatientQueryBuilder.java:166-174`; `EncounterDAO.findCurrentStage` 263-278 |
| Notifications | None for SOS (only vibration on tap). Regular cards trigger notification+sound+broadcast. Legacy `NotificationReceiver` would read SOS as latest (`fetchLatestEncounterTypeUuid` doesn't exclude it) but its alarm is never actually scheduled. | `CardGenerationEngine.java:182-187,265-272`; `utilities/NotificationReceiver.java:62-84`; `EncounterDAO.java:679-714`; `TimelineVisitSummaryActivity.java:1317-1334` |
| Sync push | Encounter pushed with `encounterType = LCG_SOS uuid`, `encounterDatetime`, provider (role `73bbb069-…`), and all obs incl. `SOS_STAGE_HOUR` and any `MISSED_ENCOUNTER`. | `utilities/PatientsFrameJson.java:215-271` |
| Doctor side (web) | Only traces: server Angular e-partogram (`epartogram.component.ts readStageData`) and `stage3.component.ts` render SOS columns from the same obs; no doctor-initiated SOS, no SOS alert to the doctor. Current monorepo `apps/web` has no SOS code. | `EpartogramDataTransformer.kt:125,153,554,587`; `Stage3DataTransformer.kt:27` |

---

## 5. Shared vs stage-specific; proposed centralized TypeScript design

### 5.1 What is shared
- Trigger, confirmation, encounter shape (`LCG_SOS` type + single `SOS_STAGE_HOUR` obs), numbering algorithm, label grammar `Stage{X}_Hour{Y}_SOS{n}`, timeline semantics, "excluded from latest card", risk inclusion, sync payload — identical for all monitoring stages.
### 5.2 Stage-specific
- Stage code in the label: new Stage 1 → `1`, Stage 2 → `2`, new Stage 4 (postpartum) → **`3`** (wire format must stay `Stage3_` for server/web/LCG compatibility).
- Field set: Stage 1/2 = full stage form (union of all frequency flags); Stage 4 = the regular postpartum form (newborn section gated on live birth).
- Validation: per-stage validators (Stage 4 skips the pulse/BP/temp range checks and uses the postpartum validator).
- Report: LCG (stage 1/2) widens hour columns; postpartum inserts "SOS" columns.
- Not allowed: new Stage 3 (delivery form) has no SOS of its own; a pre-delivery-form SOS is labelled with the last Stage 2 card.

### 5.3 Proposed API (`packages/clinical-rules/src/sos/`)
```ts
export const LCG_SOS_ENCOUNTER_TYPE = '6ce3e2eb-35d4-4aa2-aa77-6d1d3b3f524a';
export const SOS_STAGE_HOUR_CONCEPT = '2c3fb8df-b844-4e4c-8852-40917a98eef8';

export type MonitoringStage = 1 | 2 | 4;           // app stages that can raise SOS
export type WireStage = 1 | 2 | 3;                 // Android/OpenMRS stage digit
export const toWireStage = (s: MonitoringStage): WireStage => (s === 4 ? 3 : s);
export const fromWireStage = (w: WireStage): MonitoringStage => (w === 3 ? 4 : w);

export interface SosLabel { wireStage: WireStage; hour: number; index: number }
export const SOS_LABEL_RE = /^Stage(\d+)_Hour(\d+)_SOS(\d+)$/;
export function formatSosLabel(l: SosLabel): string;          // "Stage1_Hour3_SOS2"
export function parseSosLabel(v: string): SosLabel | null;    // strict, null on garbage
export function isSosEncounter(e: { encounterTypeUuid: string }): boolean;

export interface RegularCardRef { name: string /* Stage1_Hour3_2 */; encounterTime: string }
export interface SosVisitState {
  visitCompleted: boolean;
  userHasEditAccess: boolean;      // assigned nurse
  decisionPending: boolean;
  latestRegularCard: RegularCardRef | null;  // Android "latest card" (excl. VISIT_COMPLETE/LCG_SOS/ADMISSION)
  existingSos: Array<{ label: string | null; encounterTime: string; voided?: boolean }>;
  pendingSosCount?: number;        // unfilled SOS cards (for an optional guard)
}
export type SosBlockReason = 'VISIT_COMPLETED' | 'NO_ACCESS' | 'NO_REGULAR_CARD'
  | 'UNPARSEABLE_REGULAR_CARD' | 'DECISION_PENDING' /* policy flag */ | 'SOS_ALREADY_PENDING' /* policy flag */;

export function canRaiseSos(s: SosVisitState, policy?: SosPolicy):
  { allowed: true; stage: MonitoringStage; hour: number } | { allowed: false; reason: SosBlockReason };

/** Android parity: n = (latest SOS by time has same wireStage & hour) ? its n + 1 : 1. */
export function nextSosLabel(stage: MonitoringStage, hour: number,
  existingSos: SosVisitState['existingSos'], mode?: 'androidParity' | 'maxInHour'): string;

export function buildSosEncounter(input: { visitUuid: string; providerUuid /* logged-in user */: string;
  creatorUuid: string; nowUtc: Date; label: string; uuid: () => string }):
  { encounter: EncounterDraft; obs: ObsDraft[] };   // single obs; caller writes both in ONE transaction

export function sosFieldSet(stage: MonitoringStage, ctx: { liveBirth: boolean }): FieldId[];
// stage 1/2: every field of the stage form (onlyOneHour|halfHour|fifteenMin|eachEncounter|fiveHour)
// stage 4: regular postpartum form (newborn section only if liveBirth)
export function sosValidator(stage: MonitoringStage): Validator;   // = regularCardValidator(stage)

export function cardWritability(cards: TimelineCard[], ctx: { decisionPending: boolean; visitCompleted: boolean }):
  Map<string, 'WRITE' | 'EDIT' | 'READ' | 'MISSED'>;   // shared by SOS and regular cards

export function excludeSosFromSchedule<T extends { encounterTypeUuid: string }>(encs: T[]): T[];
export function sosReportPlacement(stage: MonitoringStage, ...): /* LCG sub-column or postpartum inserted column */;
```
Keep labels as the persisted source of truth (`SOS_STAGE_HOUR` value), compute stage/hour from them everywhere (timeline, LCG, risk), never from the encounter type name.

---

## 6. Bugs, edge cases, inconsistencies, enhancements

### Bugs (Android)
- **B1 — SOS kills the pending regular card.** Raising an SOS pushes an unfilled regular card off position 0; the adapter immediately writes a `MISSED_ENCOUNTER` obs for it (`TimelineAdapter.java:212-233`, `ObsDAO.java:552-572`). The nurse who taps SOS before filling the due card loses that card permanently. Conversely an unfilled SOS is auto-missed when the next regular card or SOS appears. Decide: in the RN app, writability should be per-card (time window), not "newest only".
- **B2 — SOS during decision pending is dead on arrival.** Button allowed (§1), but with `isDecisionPending` the newest card goes to the else-branch → MISSED obs inserted instantly (`TimelineAdapter.java:189,201,212-233`). Either block SOS while pending or allow filling it.
- **B3 — Wrong provider.** SOS encounter provider = provider of the latest regular card (`TimelineVisitSummaryActivity.java:1514`), so after a shift hand-over the SOS is attributed to the previous nurse. Use the logged-in provider.
- **B4 — Non-atomic write.** Encounter and obs written separately (`1519`, `1532`). If the obs fails: timeline treats it as NORMAL text, opens a Stage-1 form even in stage 2/4 (`TimelineAdapter.java:363-367`: empty value → default stage 1), LCG/postpartum/risk ignore it, and numbering resets to 1 (duplicate labels). Also `RuntimeException` crash on DAO error (`1537`).
- **B5 — Same-second ties.** `encounter_time` has 1-second resolution and both "latest SOS" and the timeline order by it. Two SOS in the same second (double-tap / quick repeat) → `LIMIT 1` picks arbitrarily → both may get `SOSn` with the same n. Two in the same *minute* are fine. Add a monotonic tie-breaker (created_at ms, sequence) or compute `max(n)` over all SOS in that stage-hour.
- **B6 — Numbering compares only the latest SOS.** If the latest SOS's obs is missing/voided, or rows arrive out of time order (manual clock change, server pull with different time format), numbering restarts at 1 → duplicate labels. `maxInHour` mode avoids this.
- **B7 — Mixed time formats.** Ordering is lexicographic on strings; local writes are `yyyy-MM-dd HH:mm:ss`, but other formats exist in the data (the transformer has `convertEncounterTime`; `UTC_FORMAT` history `AppConstants.java:61-63`). `'T'` sorts after `' '`, so an ISO-formatted row always looks "latest". Normalize to epoch ms in the new store.
- **B8 — `DELIVERY_OUTCOME_STAGE3` not excluded from "latest card".** If it is the latest (insert failure of Stage3_Hour1_1, or same-second tie — `WomenDeliveryDetailsActivity.kt:479` vs `EncounterDAO.java:927-931`), SOS silently does nothing (name has no "hour") and the card engine sets decision pending (already noted as F6 in `apps/mobile/LABOUR_CARD_GENERATION_PLAN.md:94`).
- **B9 — Silent failures.** No toast when SOS is refused (no regular card / unparseable name) (`1442,1454,1460,1468`).
- **B10 — Access-flag race.** `hwHasEditAccess` is computed on a background executor (`633-636`) and defaults to `true`; first `manageEndStageButtonText` call can enable SOS for a non-assigned nurse.
- **B11 — Vibration before confirmation**, every tap (`232-241`), and no double-tap guard on "Yes".
- **B12 — Unfilled SOS on completed visit** stays "Tap here to capture" (pending) text but disabled; never marked missed (position-0 branch runs before the VCE lock, `TimelineAdapter.java:189-200,289-292`).

### Edge cases
- **Stage boundary:** after "End Stage 1" the `Stage2_Hour1_1` card is created immediately (`TimelineVisitSummaryActivity.java:1124-1135`), so an SOS right after is `Stage2_Hour1_SOS1`. Between "End Stage 2 → labour" and the delivery form, SOS is labelled with the last Stage 2 hour. Once postpartum starts, `Stage3_Hour1_SOS1` (n resets because stage differs).
- **Hour labelling lags real time** when the 60 s job is late or the device was off (hour = last generated card's hour).
- **SOS beyond limits:** after Stage1_Hour15_2 / Stage2_Hour5_4 / Stage3_Hour4_1, decision pending → B2.
- **Restart:** numbering is DB-derived → survives restart; in-memory nothing.
- **Timezone:** stored in UTC; displayed via `utcToLocalDate` (`TimelineAdapter.java:145,250`); BS date conversion for Nepal (`252`). Device timezone change is harmless; manual clock change is not (B6/B7).
- **Prolonged-labour warning** ignores SOS (good) but risk includes SOS (intended).

### Inconsistencies
- SOS form in Stage 1/2 is a superset including all 4-hourly fields every time; postpartum SOS is just a regular card. Confirm with clinicians whether SOS should be "full form" or "any subset, nothing mandatory".
- Regular cards carry `ENCOUNTER_TYPE=NORMAL`; SOS carries no ENCOUNTER_TYPE obs, only SOS_STAGE_HOUR — type detection relies on a substring (`_SOS`).
- `SOS_STAGE_HOUR` uses the Android stage digit (3 = postpartum) while the new app calls it Stage 4 — keep wire format, map in one place.
- UI copy: dialog "Are you sure to capture the  data now?" (double space), "You have submitted an SOS observation data".
- Timeline shows no "SOS #n / hour" label although the data has it.

### Enhancements for the new shared package
1. Per-card time-window writability instead of "newest only" (fixes B1/B2) — needs a product decision since parity would reproduce the bug.
2. Single transaction for encounter + obs; logged-in provider; epoch-ms ordering with tie-breaker; `maxInHour` numbering.
3. Explicit `canRaiseSos` reasons surfaced to the UI; optional guard "an SOS is already pending".
4. Show `SOS n · Stage X · Hour Y` on the timeline card; keep the red "SOS" markers in LCG/postpartum print.
5. Optional: trigger an immediate background sync after raising/saving an SOS so the doctor sees it promptly; optional doctor notification (no Android precedent).
