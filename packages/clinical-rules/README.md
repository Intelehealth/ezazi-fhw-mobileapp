# `@ezazi/clinical-rules`

Clinical rules of the eZAZI / eLCG labour-monitoring app, shared by the mobile app and the web app.
Ported from the Android app in production (`elcg-fhw-mobileapp` @ `ezazi_sprint_47_whitelabel_master`, `8185b00`).

## Ground rules

- **Pure functions only.** No database, no network, no React / React Native / DOM, no Node built-ins, no runtime dependencies.
- **No clock.** Every time-based function takes `now` (epoch ms) as a parameter.
- **No uuids.**
  - Cards are identified by their encounter type **name** (`'Stage1_Hour1_1'`).
  - Fields name their concept by the app's **constant name** (`conceptKey: 'BASELINE_FHR'`).
  - Each app resolves uuids from its own constants (mobile: `core/db/constants/`).
- **Returns plain data.** `decideNextStep` says "create card X"; the app decides how to store it.
- **Same for every client, except numbers:** a validation range's min/max, an existing alert bound's value, and the risk-score numbers may differ, in three layers (ARCHITECTURE_RULES §7a): the Android base, the client's **profile** in this package (`RANGE_PROFILES`, `ALERT_PROFILES`, `RISK_PROFILES`; empty = Android), and server config resolved by `resolveRangeTable` / `resolveAlertTable` / `resolveRiskScore`. Fields, options, comparisons and checks are the same everywhere.
- **One public API:** import from `@ezazi/clinical-rules` only, never from an internal file.

### Enforced by eslint

| Where | Rule |
|---|---|
| This package's source (root `.eslintrc.cjs`) | No import of an app, React / React Native / Expo, drizzle / axios / `@ezazi/api-client`, `@ezazi/config`, or Node built-ins. No uuid or OpenMRS concept id (`5090AAAA…`) literal, including in template strings. No `Date.now()` / `new Date()` without an argument. No `fetch`, `window`, `performance`, `process` and similar globals. No `enum` |
| Its tests | The "no app import" rule only |
| `apps/mobile` | Import `@ezazi/clinical-rules` from the root only |

## Card generation (Stage 1 and Stage 2)

| Stage | Cards | Gap | Last card | Decision Pending |
|---|---|---|---|---|
| `stage1` | 30: `Stage1_Hour1_1` … `Stage1_Hour15_2` | 30 min | `Stage1_Hour15_2` (at 870 min) | 900 min (15 h) |
| `stage2` | 20: `Stage2_Hour1_1` … `Stage2_Hour5_4` | 15 min | `Stage2_Hour5_4` (at 285 min) | 300 min (5 h) |

| Function | Use |
|---|---|
| `decideNextStep(latestCard, now)` | The 1-minute timer decision for one visit: `createCard`, `markDecisionPending`, `preSync`, `wait`, `notMonitored` or `invalidTime` |
| `getUpcomingStep(latestCard)` | The next card (or Decision Pending) and when it is due, for countdowns |
| `getStageStart(stage, now)` | What starting Stage 1 or Stage 2 writes |
| `findCard`, `getNextCard`, `getFirstCard`, `getStageCards`, `getStageWindowMinutes` | Card table lookups |
| `parseUtcTimestamp`, `formatUtcTimestamp`, `wholeMinutesBetween` | The card clock: `yyyy-MM-dd HH:mm:ss` UTC |

**`latestCard`** is `{ name, encounterTime }` of Android's "latest card":
- the visit's newest **non-voided** encounter, excluding `VISIT_COMPLETE`, `LCG_SOS` and `ENCOUNTER_ADMISSION` (`EncounterDAO.getEncounterByVisitUUIDLimit1`; mobile: `encounter.findLatestClinicalByVisit`);
- any other name (for example `DELIVERY_OUTCOME_STAGE3`, a visit note) returns `notMonitored`.

**Rules reproduced** (`CardGenerationEngine.java` 111–146, 275–285, 322–352, 390–400; tested against a port of that code on every card, every second from −3 to +40 minutes):
- **When the next card is due.** Minutes since the latest card are whole minutes, truncated toward zero. At the gap (30 / 15) the next card is due, timed **now**; one minute before (29 / 14), `preSync`.
- **No backfill.** Each card counts from the previous card's real time, so a late tick yields one card.
- **End of a stage.** After the stage's last card: `markDecisionPending` with `'true'`, **on every later tick**. Android skips the write when the value is already `'true'` (`CardGenerationEngine` 290–291), so the app must too. The timer never moves a visit from Stage 1 to Stage 2.
- **What a card carries.** A timer card carries the `NORMAL` marker (the `ENCOUNTER_TYPE` obs) and `privacynotice_value` `'true'`. Stage 2's first card has both; Stage 1's first card has the marker but no privacy value (see the deviation below).
- **Stage starts** come from user actions:
  - Stage 1 on admission, and only for a new visit;
  - Stage 2 on "End Stage 1".

  Both leave Decision Pending `'false'`. Android skips that write when it is already `'false'`.

**Deviations from Android:**

| Android | Here | Why |
|---|---|---|
| An unreadable card time counts as "now", so the visit silently never advances | `invalidTime` | The caller can log it; the effect is still "no card" |
| Lenient time parser: also reads trailing text (`+0530`, `Z`), extra spaces, single-digit fields, and rolls over impossible dates (`02-30`) | Exact shape only, plus an ignored fractional-seconds suffix (`.0`) and native digits | Every writer (Android, the RN app, the server pull) uses the exact shape (mobile `core/utils/datetime.ts`) |
| Card name matched with `toLowerCase().contains("stage1")` | Exact name from the card table | Names come from the app's constants |
| A `hour ≥ 21 → Stage 2` branch | Not ported | Unreachable: Stage 1's limit card is `Stage1_Hour15_2`, so hour 16 is never generated |
| A card type missing from the device's uuid table is silently skipped | Always returns the card | Mobile resolves names from constants, which hold all 58 cards |
| Times are formatted in the device language, so a Marathi, Bengali or Assamese phone may write native digits (`२०२६-…`) | Always English digits (`2026-…`); native digits are still read | Data in the DB is English only (decided 2026-10-15) |
| Stage 1's first card has no `NORMAL` marker (`AdmissionWriter`, Nepal's `PatientDetailActivity`) | `getStageStart('stage1')` gives the marker too; SOS cards are unchanged | Marked like the timer cards (decided 2026-10-27). Android's e-partogram shows `ENCOUNTER_TYPE` in row 24, so that card's column now shows `NORMAL` like the rest |

## Card status on the timeline

`getCardStatus(card, visit)` gives each card's `state` (`pending` / `submitted` / `missed`), its `access` (`write` / `edit` / `read` / `none`), whether the edit icon shows, and whether the card engine must write the missed marker. It follows Android's `TimelineAdapter.onBindViewHolder` (whitelabel-master `b3ddd15`):

- Only the newest card (SOS cards included) is open, and not during Decision Pending: empty it is `pending` / `write`; filled it is `submitted` / `edit`.
- Every other card is `submitted` / `read` when it has real obs (anything but the card marker, SOS label and missed marker), otherwise `missed`, and gets the missed marker once.
- A completed visit, or a provider who does not hold the visit, opens nothing and shows no edit icon.

The app passes plain facts (newest or not, has real obs, has the marker, Decision Pending, visit complete, visit holder). "Upcoming" is not a stored card: show it with `getUpcomingStep`.

**Deviations from Android:**
- **The missed marker is written by the card engine, for every stage** (decided 2026-10-23). Android writes it while drawing the timeline.
- **Android's `isNewEncounterCreated` screen flag is not ported** (confirmed 2026-10-27). It makes the newest filled card read-only until the timeline screen is reopened after a timer-created card; here the newest filled card stays editable.

## SOS cards (Stages 1, 2 and 4, one shared rule)

From `TimelineVisitSummaryActivity.collectEmergencyData` (1440–1544), the SOS button (1590–1596, 1691), `EncounterDAO.getSosEncounterByVisitUUIDLimit1`, `ObsDAO.getLatestSosObsByEncounterUuid`, `EncounterTypeResolver.kt` and `TimelineAdapter.nextIntent` (357–367). Tested against a port of that code.

| Function | Use |
|---|---|
| `decideSos(request, now)` | The SOS tap: `createSos` (label, time, provider and privacy notice to write) or `blocked` with a reason |
| `formatSosLabel`, `parseSosLabel`, `parseCardStageHour`, `stageDigit` | The `SOS_STAGE_HOUR` label `Stage{X}_Hour{Y}_SOS{n}` |
| `getSosCardStage(label)` | The stage an SOS card opens in (Stage 1 when the label is missing, as Android) |
| `resolveEncounterKind(value)` | `NORMAL` or `SOS` from a card's ENCOUNTER_TYPE / SOS_STAGE_HOUR value |

**`request`:**
- `visitCompleted`, `isVisitHolder` and `decisionPending` (DECISION_PENDING is `'true'`);
- `latestCard`: Android's "latest card", the same query as the timer, with its `providerUuid` and `privacyNoticeValue`;
- `latestSosLabel`: the `SOS_STAGE_HOUR` value of the newest non-voided `LCG_SOS` encounter.

**Rules reproduced:**
- **When it's blocked.** Blocked on a completed visit (Android hides the button) and for a nurse who doesn't hold the visit (button disabled). Nothing happens when there's no latest card or its name is not a stage card (Android returns silently).
- **Deviation, blocked during Decision Pending** (decided 2026-10-15: no activity after Decision Pending). Android allows it, and the SOS card is "missed" at once.
- **No count limit.**
- **The label.**
  - X and Y come from the latest card's stage digit and hour. Stage 4 keeps Android's digit **3** (`Stage3_Hour2_SOS1`), because the server, web and print read it.
  - n is the previous SOS's n + 1 when it has the same stage and hour, otherwise 1 (also when the previous label is missing or unreadable).
- **What gets written.** An `LCG_SOS` encounter timed now (UTC, no ms), with **provider and privacy notice copied from the latest card**, as Android does. Plus one `SOS_STAGE_HOUR` obs = label (creator = user, no comment). **No** `ENCOUNTER_TYPE` obs.
- **Write order (mobile).** The encounter first, then the obs with that encounter's uuid, in one `transact` (parent before child, `DB_CONVENTIONS.md` §2). Android writes the two separately.
- **SOS cards and the timer.** An SOS card is ignored by the timer (excluded from "latest card") and shows every field of its stage (`getSosLayout`).

**Decided (2026-10-15), keep Android:** when an SOS is created, the card that was newest on the timeline (normal or SOS) is no longer the newest, so it can no longer be filled. If it has no captured values it is marked **Missed** (`MISSED_ENCOUNTER` obs); a card with data stays **Submitted**. Either way it is not editable after that. `getCardStatus` decides this; the mobile card engine writes the Missed marker.

**Kept for parity, to be checked:** the provider is copied from the previous card rather than taken from the logged-in nurse (open question SOS3, `apps/mobile/.notes/OPEN_QUESTIONS.md`, local notes).

**Malformed labels, not reproduced** (decided 2026-10-15; no writer produces them): a trailing `_` (`Stage1_Hour3_SOS2_`), a card name whose last part is not a number (`Stage1_Hour3_x`), a stage digit missing (`Stage_Hour1_SOS1`) and an index too large for a Java `int`.

## Partogram fields (Stage 1 and Stage 2)

From `PartogramConstants.getSectionParamInfoMasterMap` (120–481) and `PartogramDataCaptureActivity` (field filters 1016–1167, saving 420–911).

- **26 fields in 6 sections**, in Android order: Supportive care 4 · Baby 6 · Woman 6 · Labour Progress 4 · Medication Administration 3 · Shared Decision Making 3. Data: `STAGE1_AND_2_FIELDS`, `STAGE1_AND_2_SECTIONS`.
- **Each field holds:**
  - `id` and `conceptKey`;
  - `labelKey` (i18n) + `androidLabel` (Android's English text);
  - `input` (type and Android's input limits);
  - option `value`s exactly as Android stores them;
  - `storage`;
  - `frequency` per stage;
  - `androidSource`.
- **Which card shows which field:** `getCardLayout(cardName)` for a regular card and `getSosLayout(stage)` for an SOS card (every field). Both return `{ stage, sections }`, empty sections left out, so a screen builds its tabs from it. The 4-hourly exam cards are `EXAM_CARD_NAMES` (Android `checkFiveHourField`).
- **Stage-specific options:** Cervix is `10…5` in Stage 1 and `P` (Pushing) / `10` in Stage 2 (`getFieldOptions(field, stage)`).
- **Oxytocin and IV Fluids inputs:**
  - status options, IV fluid types ("Other IV Fluid*" is a text box stored as type `Other` + `otherType`) and sub-input labels: `INFUSION_*`; their limits are in `INFUSION_INPUT_LIMITS`;
  - both open with Yes/No, defaulting to No. **Medicine does too**, so a Save writes `"No"` for all three once their section is shown; an empty card may be saved.
- **Free text** (Supervisor Doctor, IV "Other"): Android keeps only ASCII letters, digits, punctuation and space, and upper-cases the first letter: `filterFreeText`.
  - **Deviation, Android bug not ported** (decided 2026-10-15): once Supervisor Doctor's text ends in `.`, Android limits the box to 4 characters (`Dr. Rao` saves as `Dr.`).
  - Android capitalises only text typed at the very start; `filterFreeText` capitalises the first character of the whole text.

**Concepts:** every field's `conceptKey` is the name of a constant in `apps/mobile/src/core/db/constants/obs.ts`; a mobile test fails if one is missing.

**Deviation:** Android also uses the card's encounter type when choosing fields. A regular card carrying a legacy `"SOS"` type would show every field. Here, a regular card always uses `getCardLayout` and an SOS card `getSosLayout`. This only differs for legacy or malformed rows. **Decision pending (2026-10-27): kept as is until decided.**

## Saving format (same as Android)

| `storage` | Fields | Android writes | `comment` |
|---|---|---|---|
| `value` | 21 fields (selects, numbers, Supervisor Doctor) | One obs with the option value / typed value. Skipped when empty on a new card; **on an edited card a cleared value is saved as an empty value** | Alert code (`'G'` / `'R'`, `''` when empty), as Android's `getAlertNameUpdated`. Decided 2026-10-23; DB_CONVENTIONS updated to match |
| `infusion` | Oxytocin, IV Fluids | `"No"` (`NO_RESPONSE_VALUE`) when No; otherwise one obs with Gson JSON (`encodeInfusion`) | none |
| `medicineList` | Medicine | `"No"` when No; otherwise one obs per medicine, `Form \| Name \| … ` (`encodeMedicine`) | `''` |
| `noteList` | Assessment, Plan | One obs per note, the note text | none |

- **Infusion JSON key order:** Gson writes keys in the order Android's runtime (ART) lists the class's fields, which is by field name: `infusionRate, infusionStatus, otherType, strength, type`. Gson also drops nulls and HTML-escapes `< > & = '`.
  - **This order is inferred from how ART works. Confirm it with one real stored Oxytocin or IV value from a device or the server.**
  - Reading (`decodeInfusion`) accepts any key order, and numbers.
  - Not reproduced (malformed, never written; decided 2026-10-15): Gson's lenient reading of single-quoted or unquoted JSON, and keeping a number's exact text (`20.0` reads as `"20"`). `isNoResponse` also trims, where Android does not.
- **Trimming:** text is trimmed like Java `String.trim()` (no Unicode spaces).

### Building the obs to save

- `buildNewCardObs(input, notes)`: the obs Android's `saveObs` writes for a new card, in field order. A filled value gets its alert code in `comment`; "No" or the infusion JSON for Oxytocin and IV Fluids; "No" or one obs per medicine; one obs per note. Empty values write nothing; non-value rows leave `comment` null, as Android.
- `buildEditedCardObs(stored, input, notes)`: re-saving a card as Android's EDIT save (decided 2026-10-31). It returns obs to insert, obs to rewrite in place by uuid, and obs uuids to void: every shown field rewrites its oldest live row with the new value and alert code (a cleared number saved empty), a field with no row gets a new one, Yes after "No" rewrites or voids the stale "No", the same infusion JSON is never written twice, saved medicines are left as they are and new or edited ones are new rows (the old row is not voided, as Android; open point), Medicine "No" voids every medicine, and saved notes are rewritten as they are with new ones added.

Each draft carries the field's `conceptKey`; the app resolves it to the concept uuid and adds the encounter, creator and time in one `transact`.

**Same as Android since 2026-10-31:** an edited obs is updated in place. Whether to keep history instead (write-new, or void the old row) is still open; see `apps/mobile/LABOUR_OPEN_POINTS.md`. Medicines are matched by their stored text, since the app's medicine list keeps no row id; the result matches Android's `isRecordFromLocalDb` check.

## Validation ranges (per client)

| Range | Android | Checked |
|---|---|---|
| Baseline FHR | 90–220 bpm | on Save |
| Pulse | 30–250 bpm | on Save |
| Systolic BP | 30–300 mmHg | on Save |
| Diastolic BP | 20–180 mmHg, and below systolic; **only when systolic is also filled** | on Save |
| Temperature | 89.6–109.0 °F | on Save |
| Duration of contractions | 0–100 s | on Save |
| Oxytocin strength | 1–10 U/L | **while typing only**: the value is cleared. Save only checks it is not empty |
| Infusion rate | 5–60 drops/min | while typing and on Save |

- **Profiles:** `RANGE_PROFILES` has one profile per client (`default`, `nepal`). Both are empty today, so every client uses Android's values. The numbers of all three profile kinds (ranges, alerts, risk) are written in one file, `ranges/clientProfiles.ts`; a test replaces it with non-empty profiles to prove the layer order (`clientProfileLayers.test.ts`).
- **Which profile:** the app passes it. Mobile uses `RANGE_PROFILE` from `src/core/config/rangeProfile.ts`, which follows the build client automatically.
- **One place for numbers:** every min/max is in `ranges/baseRanges.ts`, every keystroke limit in `ranges/inputLimits.ts` (`INPUT_LIMITS` for fields, `INFUSION_INPUT_LIMITS` for the Oxytocin and IV Fluids inputs). Change a value there and every field and rule follows.
- **Reading a range:** `getRangeFor(source, fieldOrInputId)` (null when it has none), `getValidationRanges(source)`, `getValidationRange(source, id)`. A `source` is a profile id or a `ResolvedRangeTable` (`RangeSource`); every check that takes a profile id takes either.
- **Guard rails (types and tests):** a profile can only name known ranges, can only change min/max, and must keep `0 ≤ min < max` within the field's input box and decimals.

### Ranges from server config (decided 2026-11-26)

An admin may change the min and max of a range through server config. `resolveRangeTable(profile, overrides)` applies them on top of the build profile and returns `{ table, issues }`:

| Server value | Result | Issue |
|---|---|---|
| Missing or `null` | The profile's value | none |
| Inside the outer limit | Used | none |
| Outside the outer limit | Clamped to the limit | `clamped` |
| Not a number, or more decimals than the input box takes | The profile's value | `invalidValue` |
| `min ≥ max` after the above | The profile's range, both bounds | `minNotBelowMax` |
| `min` or `max` sent without both `unit` and `decimals` | The profile's range | `unitOrDecimalsMissing` |
| Sent with a `unit` other than the package's | The profile's range | `unitMismatch` |
| Sent with `decimals` other than the input box's | The profile's range | `decimalsMismatch` |
| An id the package has no range for | Ignored | `unknownRange` |

- **Outer limits:** `RANGE_OUTER_LIMITS` / `getRangeOuterLimit(id)`. Interim: 0 to the largest value the Android input box takes (pulse 0–999, temperature 0–999.9, strength 0–99.99). The clinical team will replace them; only `ranges/rangeLimits.ts` changes.
- **Only `resolveRangeTable` makes a `ResolvedRangeTable`** (a branded type), so an app can't hand a check an unchecked table.
- **Unchanged:** unit, decimals, check point, Android source, and every check.
- **Locked fields:** `LOCKED_FIELD_IDS` / `isLockedField(id)` are the fields config may not hide, nor disable an option of. Interim: every Stage 1/2 field, until the clinical team names the core ones. (`@ezazi/services` also locks every field and section of the other clinical screens.)

### Alert thresholds and risk numbers from server config (decided 2026-12-01)

- **Profiles:** `ALERT_PROFILES` / `getAlertThresholds(source)` and `RISK_PROFILES` / `getRiskScore(profile)`, like range profiles: each lists only what it changes; empty = Android.
- **`resolveAlertTable(profile, overrides, ranges)`** returns `{ table, issues }`. Only the number of a bound the threshold already has may change (`unknownBound` otherwise), so the comparison stays Android's. The number must be finite, with the field's decimals (`invalidValue`), and inside what a nurse can enter (the same stage's `ranges`, else the input box; `outsideInputRange`). A strict bound on the edge (`below` equal to the range's min, `above` equal to its max) could never fire and is refused (`neverFires`). Bounds that cross keep the profile's threshold (`boundsCrossed`).
- **`resolveRiskScore(profile, overrides)`** returns `{ score, issues }`: `redObs`, `cervixStalled`, `highAbove`, `mediumFrom` must be finite and ≥ 0 (`invalidValue`); `mediumFrom` below `highAbove` (`cutOffsCrossed`, both kept). `cervixLimitHoursByCm` is not configurable. No upper limit is invented: the clinical team sets one before server values apply.
- **Using them:** `getAlertCode(fieldId, value, source?)` and `computeVisitRisk(…, now, score?)` take the resolved table or numbers; without them, the Android base (unchanged behaviour).
- **Server values stay off** until clinical sign-off: the app resolves them only when its `APPLY_CLINICAL_OVERRIDES` is on (apps/mobile/docs/adr/0004).

## Validation rules (Stage 1 and Stage 2)

From `PartogramDataCaptureActivity.saveObs` (711-733), `ValidatePartogramFields`, `Medication`, `ParamInfo` and `PartogramQueryListingAdapter`. Every field is optional; a value is checked only when filled. Ranges come from the client's profile.

**On Save:** `getCardErrors(input, profile)` returns every error in Android's order (Android shows only the first). Each error has `id`, `reason`, `range` (for the message's min/max) and `messageKey`.

| Order | Field | Rule | `reason` |
|---|---|---|---|
| 1 | Oxytocin | After Yes: strength, rate and status filled; rate in range | `infusionIncomplete` |
| 2 | IV Fluids | After Yes: type, rate and status filled; rate in range | `infusionIncomplete` |
| 3 | Medicine | After Yes: at least one medicine | `medicineMissing` |
| 4–6 | Baseline FHR, Pulse, Systolic BP | In range | `outOfRange`, `notANumber` |
| 7 | Diastolic BP | Only when systolic is also filled: in range, then below systolic | `outOfRange`, `notBelowSystolic` |
| 8–9 | Temperature, Duration of contractions | In range | `outOfRange`, `notANumber` |

Contractions per 10 min has no Save check (only its 1-digit input limit).

**While typing:**

| Function | Android |
|---|---|
| `checkDiastolicTyping(systolic, diastolic)` | Clears diastolic when systolic is empty (`enterSystolicFirst`) or not above it (`notBelowSystolic`) |
| `systolicClearsDiastolic(systolic, diastolic)` | `true` when a filled diastolic is above the new systolic: clear it, silently |
| `checkStrengthTyping(text, profile)` | Oxytocin strength out of range is cleared; `"1."` is `pending` |
| `checkInfusionRateTyping(text, profile)` | Below min: `warn`, kept. Above max: cleared |
| `checkInfusionRateOnBlur(text, profile)` | Still below min when the box loses focus: cleared |

A medicine needs `MEDICINE_REQUIRED_FIELDS` before it can be added (Android `NewMedicineFragment`).

**Deviation:** Android crashes on text that is not a number in a number box; here it is `notANumber`. The input limits make it unreachable in practice.

## Delivery Details (Stage 3)

Android's Women Delivery Details form (UI: "Delivery Outcome"), ported from whitelabel-master `4a010a3` (`stage3/`, `WomenDeliveryDetailsActivity.kt`, `DeliveryDetailsUIController.kt`, `DeliveryDetailsObsMapper.kt`, `DeliveryDetailsRepository.kt`, `res/values/arrays_ezazi.xml`). Line numbers in the code comments refer to the files with CR line endings turned into LF (`tr '\r' '\n'`). The package holds what the form *is* and *accepts*; the screen, the concept uuids (mobile `core/db/constants/obs.ts`) and the save belong to the app.

| Piece | Use |
|---|---|
| `DELIVERY_FIELDS`, `DELIVERY_SECTIONS`, `getDeliveryField`, `getDeliverySectionFields` | The 26 inputs in Android's order, in 3 sections (Woman Delivery Details / Placenta & Membrane Delivery / Newborn Details): control, options with Android's stored values, `required`, `visibleWhen`, concept key, Android source |
| `isDeliveryFieldVisible`, `getVisibleDeliveryFields` | Which inputs the answers show: tear Yes → degree; mode Other, abnormality Yes, AMTSL Other, anomaly Other → their text; APGAR 1/5, resuscitation, skin-to-skin and breastfeeding show from the start and hide only for a Stillbirth (Android); Stillbirth → type of stillbirth; anomaly Yes → the list |
| `validateDelivery(input, { activeLabourDiagnosed, utcOffsetMinutes }, now)` | Save's rules, as `{ errors, warnings }` (see below) |
| `buildDeliveryObs(input)` | The obs to insert, in Android's mapper order, empty values skipped |
| `getPostpartumStart(now)` | What the save also starts: first card `Stage3_Hour1_1` with the `NORMAL` marker, Decision Pending `false`, `VISIT_RISK` `0` |
| `encodeWithDetails`, `encodeAmtsl`, `encodeBirthType`, `encodeCongenitalAnomaly` | The stored text shapes |
| `parseWallMinutes`, `wallMinutesOfNow`, `placentaIntervalMinutes` | Stored `dd/MM/yyyy` + `HH:mm` as wall-clock minutes |
| `DELIVERY_LIMITS`, `DELIVERY_INPUT_LIMITS` | Placenta interval 30 / 60 minutes, APGAR 0–10, birth weight 5 digits, birth weight guardrails (0 to 99999 g) |
| `resolveBirthWeightBounds(sent)` | The admin's birth weight min/max after the guardrails; no code default |

**Inputs and storage.** The app passes `DeliveryInput`: one answer per input id (a list for AMTSL and the anomaly types), dates `dd/MM/yyyy` (Gregorian, even in Nepal), times `HH:mm`. Stored values are Android's English strings, never labels. Examples: `Other - Breech`, `Yes - Velamentous cord`, `Oxytocin 10 IU intramuscular (IM), Other - Ergometrine`, `Stillbirth-Fresh`. The congenital-anomaly text is hand-built by Android and kept byte for byte, including the key `CONGENITAL_ANOMALY` twice and no escaping: `{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["Hypospadias", "Other"], "other_text": "…" }`. The AMTSL option "None" is exclusive (`exclusiveValue`): the screen clears the others when it is picked, and clears it when another is.

**What Save checks** (`validateFields`, in Android's order; the first error is the one Android shows):

| Rule | Reason |
|---|---|
| Date, time, mode, tear, placenta status/date/time, AMTSL, type of birth, sex, anomaly question: filled | `mandatory` |
| Shown details (mode Other, tear degree, abnormality text, AMTSL Other, anomaly list, anomaly Other): filled | `mandatory` |
| Live Birth only: APGAR 1 and 5, resuscitation, birth weight, skin-to-skin, breastfeeding, gestation: filled | `mandatory` |
| Delivery strictly before the current minute | `future` |
| Delivery strictly after the active-labour time (skipped when that value is missing or unreadable) | `beforeActiveLabour` |
| Placenta not after the current minute (equal is allowed) | `future` (on the placenta date) |
| Placenta after the delivery | `notAfterDelivery` |
| Placenta at most 60 minutes after the delivery | `tooLate` |
| APGAR 0–10 | `outOfRange` |
| Placenta more than 30 minutes after the delivery | warning `prolongedThirdStage` (does not block) |

Message keys: `delivery.validation.<inputId>.<reason>`; field labels `delivery.field.<id>`, options `delivery.option.<id>.<slug>`, sections `delivery.section.<id>`. Birth weight has **no code range** (Android has none), only 5 digits; an admin's bound, passed as `context.birthWeightBounds` (already through `resolveBirthWeightBounds`: whole grams, 0 to 99999, unit `g`), gives `outOfRange` with `error.bounds`, whenever a weight is entered (new rule, not Android).

**The device's time zone.** Android compares the typed times with the device clock in the device zone. The package has no clock or zone, so the app passes `now` and `utcOffsetMinutes` (the device's offset from UTC at `now`; mobile `-new Date(now).getTimezoneOffset()`).

**Deviations from Android:**

| Android | Here | Why |
|---|---|---|
| Stops at the first error | Returns all errors in Android's order | The tabbed screen shows a count per tab; the first one is still Android's |
| The prolonged-third-stage toast fires only when a placenta date or time is picked | `validateDelivery` returns the warning whenever the answers are valid | The screen can show it on any change |
| A hidden input keeps its text and is still saved: Perineal Tear Yes, a degree, then No saved the degree (A 434); the same for the "Please specify" texts | An input the form does not show is never stored | A stale value is wrong data |
| No birth weight range | An admin's bound is enforced (`outOfRange`) for a Live Birth only, when a weight is entered (like Android's "weight required" rule; a Stillbirth is never blocked) | Decided 2026-12-09: limits are the admin's; none by default |
| A whitespace-only "Please specify" / "Specify" text passes the mandatory check and the main value is then saved without the text (A 205 trims only Mode of Delivery) | Every text is trimmed for the mandatory check, so whitespace-only counts as empty | Decided 2026-12-09: no silent loss of the text |
| `equalsIgnoreCase` on "Other" / "Live Birth" | Exact match on the option value | Values come from the option lists, so the case cannot differ |
| Date parser accepts one-digit day and month (`SimpleDateFormat`) | Same (1–2 digits), year must have 4 | Stored values are always padded |

**Android behaviour kept on purpose** (open points for the product owner and clinicians): the delivery must be strictly before the current minute while the placenta may equal it; there is no check against admission or the Stage 2 start; birth weight and gestation are always on screen but only a Live Birth must fill them; gestation is a category (Full-term, Pre-term, IUGR, Post-term) although its label says "weeks"; Stillbirth never writes APGAR, resuscitation, skin-to-skin or breastfeeding; twins are not modelled (one baby per visit). The Perineal Tear concept is the OpenMRS-style id `123620AAAA…` (36 characters), like Weight `5089AAAA…`, not a random uuid: confirm with the backend that it is the one the server and web read.

## Add Medicine form

The form shows all ten parts Android's `NewMedicineFragment` has (decided 2026-10-23); the six in `MEDICINE_REQUIRED_FIELDS` must be filled before a medicine can be added.

- `MEDICINE_CATALOGUE`: the 39 `assets/medicines.json` entries. The name dropdown lists `catalogueLabel(entry)` ("Tablet Paracetamol 650 mg"); `findCatalogueMedicine(text)` returns the picked entry so the app fills form, name, strength, dose unit and route. A name typed by hand returns null.
- `MEDICINE_FORM_OPTIONS`, `MEDICINE_STRENGTH_OPTIONS`, `MEDICINE_DOSE_UNIT_OPTIONS`, `MEDICINE_ROUTE_OPTIONS`, `MEDICINE_FREQUENCY_OPTIONS`, `MEDICINE_DURATION_UNIT_OPTIONS`: Android's `arrays_ezazi.xml` lists, copied exactly, duplicates and spellings included. Each value is both shown and stored, and a value may also be typed.

## Controls and steppers

`getFieldControl(fieldId)` says which control a field is entered with, so both apps show the same choice (Figma "Observation flow", decided 2026-10-23): `segmented` for up to four options, `chips` for Cervix and Descent, `picker` for six options, `stepper` for numbers, and `infusion`, `medicineList`, `noteList`, `text` for the rest. The control never changes what is stored.

`getStepperSpec(id, profile)` gives a stepper's `min`, `max`, `base`, `step` and `fractionDigits`. Android had no steppers, so nothing new is invented: min and max are the client's validation range (or the keystroke limit where Android has no range, Contractions 0–9), the base the first + fills is the lowest valid value that is not an alert (FHR 110, Pulse 60, Systolic 80, Temperature 95, Contractions 3, Duration 20), and `STEPPER_STEPS` is 1, 0.1 for temperature and 5 for the infusion rate.

## Alert codes (Stage 1 and Stage 2)

`getAlertCode(fieldId, value)` gives the `obs.comment` code for one value field, as Android's `PartogramAlertEngine.getAlertNameUpdated` (whitelabel-master `4a010a3`, unchanged since `b3ddd15`; re-verified 2026-12-14, one table per field in `alerts/__tests__/stage1And2AlertParity.test.ts`):

- `ALERT_CODE.NONE` (`''`) when the value is empty;
- `ALERT_CODE.RED` (`'R'`) for an option marked `alert` in the field data, or a number past its `ALERT_THRESHOLDS` entry (Android's exact `<`, `<=`, `>`, `>=`);
- `ALERT_CODE.GREEN` (`'G'`) for any other value, including fields Android never codes red (Cervix, Descent, Supervisor Doctor).

Options match ignoring case, as Java `equalsIgnoreCase`. Infusion, medicine and note rows are never coded: the app leaves their `comment` null, as Android does. A decimal (Temperature) is read as Java `Double.parseDouble` reads it: trimmed, with an exponent or an `f`/`d` suffix (fixed 2026-12-14: `' 99.9'` was `'G'`, Android `'R'`).

**Deviations from Android:**
- **Amniotic fluid is coded** (decided 2026-10-23): `M+++` and `B` are `'R'`, the others `'G'`. Android's rule is keyed on "Amniotic fluid meconium" but the field is named "Amniotic Fluid", so on Android it is always `'G'`.
- **Text that is not a number is `'G'`.** Android throws `NumberFormatException`; the input limits make it unreachable in practice.

## Risk ranges and risk score (Stages 1, 2 and 4)

Android whitelabel-master `4a010a3`. Stage 4 is the RN app's postpartum monitoring; **Android calls it "stage 3"** (`mStageNumber == 3`, cards `Stage3_Hour1_1` …, sections "Woman Monitoring" / "Newborn Monitoring"), and the stored card names keep the digit 3.

**Two maps, in `src/risk/`** (each row: field id, concept key, section, stage(s), red rule, weight, group, Android alert line, Android risk line):

| Map | Export | Stages | Android |
|---|---|---|---|
| Stage 1 + Stage 2 (one map, shared) | `LABOUR_RISK_MAP` | `stage1`, `stage2` | `RiskConcepts.STAGE_1_2_CONCEPTS`, coded by `getAlertNameUpdated` |
| Stage 4 (its own map), woman and newborn kept apart | `POSTPARTUM_RISK_MAP` (`[womanMonitoring]`, `[newbornMonitoring]`), `POSTPARTUM_WOMAN_RISK_MAP`, `POSTPARTUM_NEWBORN_RISK_MAP` | `stage4` | `STAGE_3_WOMAN` + `STAGE_3_NEWBORN`, coded by `getStage3AlertName` |

- `getRiskMap(stage)`: `stage1` and `stage2` return the same array (`LABOUR_RISK_MAP`); `stage4` returns woman then newborn.
- Numbers live in `src/ranges/`: Stage 1/2 bounds in `ALERT_THRESHOLDS`, Stage 4 bounds in `POSTPARTUM_ALERT_THRESHOLDS`, Stage 4 min/max in `POSTPARTUM_VALIDATION_RANGES`. Stage 1/2 red options stay with their field (`alert: true` in `STAGE1_AND_2_FIELDS`); Stage 4 red answers are in its map (Stage 4 has no field data yet).
- **Weights are data:** each row names a `RISK_SCORE` key (`weight: 'redObs'`, 1 today); the BP pair is `group: RISK_GROUP.BLOOD_PRESSURE` (the group adds its highest weight once). The cervix adds `RISK_SCORE.cervixStalled` (2). A weight change is a data change.
- `getPostpartumAlertCode(fieldId, value)` codes a Stage 4 value as `getStage3AlertName`; `getAlertCode` stays the Stage 1/2 coder.
- **Stage 4 numbers are Android's, for every client (decided 2026-12-15, matches Android):** the Stage 4 (postpartum) risk numbers have no client-profile or server-config layer; they stay fixed to Android (`POSTPARTUM_ALERT_THRESHOLDS`, `POSTPARTUM_VALIDATION_RANGES`). The postpartum mother's pulse, BP and temperature use Android's own postpartum numbers, whatever a client's Stage 1/2 profile changes for the same concepts.

### Stage 1 and Stage 2 (one table)

Weight: `redObs` (1). `PartogramAlertEngine.java` / `RiskConcepts.kt` lines.

| Field | Red when | Green | Alert line | Risk line |
|---|---|---|---|---|
| Companion | `N` | `Y`, `D` (Woman Declines) | 206-212 | 9 |
| Pain relief | `N` | `Y`, `D` | 213-219 | 10 |
| Oral fluid | `N` | `Y`, `D` | 220-226 | 11 |
| Posture | `SP` (Supine) | `MO` | 227-233 | 12 |
| Baseline FHR | < 110 or ≥ 160 | 110-159 | 236-244 | 13 |
| FHR deceleration | `L` (Late) | `N`, `E`, `V` | 245-252 | 14 |
| Amniotic fluid | `M+++`, `B` (deviation, see above) | `I`, `C`, `M+`, `M++` | 253-262 | 15 |
| Fetal position | `P`, `T` | `A` | 263-272 | 16 |
| Caput | `+++` | `0`, `+`, `++` | 273-280 | 17 |
| Moulding | `+++` | `0`, `+`, `++` | 281-289 | 18 |
| Pulse | < 60 or ≥ 120 | 60-119 | 291-299 | 19 |
| Systolic BP (BP group) | < 80 or ≥ 140 | 80-139 | 300-306 | 20 |
| Diastolic BP (BP group) | ≥ 90 | < 90 | 307-313 | 21 |
| Temperature °F | < 95 or ≥ 99.5 | 95-99.4 | 314-323 | 22 |
| Urine protein | `P2+`, `P3+`, `P4+` | `Negative`, `Trace`, `P1+` | 324-340 | 23 |
| Urine acetone | `A2+`, `A3+`, `A4+` | `Negative`, `Trace`, `A1+` | 341-356 | 24 |
| Contractions per 10 min | ≤ 2 or > 5 | 3-5 | 358-371 | 25 |
| Duration of contractions | < 20 or > 60 s | 20-60 | 372-381 | 26 |

### Stage 4: Woman Monitoring

Weight: `redObs` (1). Numbers are read as Java does (`Integer.parseInt`: sign and ASCII digits only, no spaces, within `int`; `Double.parseDouble`: trimmed, exponent, `f`/`d` suffix); **a number Java cannot read gets no code (`''`), not `'G'`** (Android catches the exception, line 523). Stored Yes/No answers are `YES`/`NO` (the generic radio); `Y`/`N` are accepted too, ignoring case. Pulse, BP, temperature and assessment are the Stage 1/2 concepts and field ids.

| Field | Concept key | Red when | Alert line | Risk line | Validation range (`ValidationConstants.kt`) |
|---|---|---|---|---|---|
| Pulse | `PULSE` | < 60 or ≥ 120 | 417-421 | 32 | 30-250 bpm |
| Systolic BP (BP group) | `SYSTOLIC_BP` | < 80 or ≥ 140 | 423-427 | 33 | 30-300 mmHg |
| Diastolic BP (BP group) | `DIASTOLIC_BP` | ≥ 90 | 429-433 | 34 | 20-180 mmHg (and below systolic) |
| Temperature °F | `TEMPERATURE` | < 95 or ≥ 99.5 | 435-438 | 35 | 89.6-109.0 |
| Respiratory rate | `RESPIRATORY` | > 30 | 440-444 | 36 | 10-80 /min |
| Blood loss | `BLOOD_LOSS_MOTHER` | ≥ 500 ml | 446-450 | 37 | 0-3000 ml |
| Uterus contracted | `UTERUS_CONTRACTED_MOTHER` | `N` / `NO` | 452-455 | 38 | - |
| Urine passed in 2 hours | `URINE_PASSED_MOTHER` | `N` / `NO` | 457-460 | 39 | - |
| Hematoma | `HEMATOMA_MOTHER` | `Y` / `YES` | 462-465 | 40 | - |
| Any signs of ongoing complications | `ONGOING_COMPLICATIONS_MOTHER` | JSON `any ongoing complication` = `yes` (trimmed, any case) | 467-470, 394-405 | 41 | - |
| Assessment | `ASSESSMENT` | never coded (`''`, no branch) | 526-529 | 42 | - |
| Plan | `PLAN_MOTHER` | never coded | 526-529 | 43 | - |

**Respiratory rate, decided 2026-12-14 (product owner):** red above 30, as `getStage3AlertName` codes it. `RiskConcepts.kt` 133-134 shows "<10 or >80 breaths/min" as the alert text, but that is the validation range (`WOMAN_RESPIRATORY_RATE_MIN/MAX`); the engine is what stores `'R'`.

### Stage 4: Newborn Monitoring

| Field | Concept key | Red when | Alert line | Risk line | Validation range |
|---|---|---|---|---|---|
| Grunting | `GRUNTING_NEWBORN` | `Y` / `YES` | 477-484 | 49 | - |
| Chest indrawing | `CHEST_INDRAWING_NEWBORN` | `Y` / `YES` | 477-484 | 50 | - |
| Fast breathing | `FAST_BREATHING_NEWBORN` | `Y` / `YES` | 477-484 | 51 | - |
| Respiratory rate | `RESPIRATORY_RATE_NEWBORN` | > 60 | 486-490 | 52 | 10-98 /min |
| SpO2 | `SPO2_NEWBORN` | < 92 % | 492-496 | 53 | 30-100 % |
| Feet warm | `FEET_WARM_NEWBORN` | `N` / `NO` | 498-501 | 54 | - |
| Temperature °F | `TEMPERATURE_NEWBORN` | < 97.7 or > 99.5 (strict: 99.5 is green) | 503-507 | 55 | 89.6-109.0 |
| Colour of the skin (Cyanosed) | `SKIN_COLOR_NEWBORN` | `Y` / `YES` | 477-484 | 56 | - |
| Umbilical cord oozing | `UC_OOZING_NEWBORN` | `Y` / `YES` | 477-484 | 57 | - |
| Suckling & Feeding | `SUCKING_FEEDING_NEWBORN` | `N` only (`NO` and `Not yet breastfed` are green; the dropdown stores `Y`/`N`) | 509-512 | 58 | - |
| Any signs of ongoing complications | `ONGOING_COMPLICATIONS_NEWBORN` | JSON `any ongoing complication` = `yes` | 514-517, 394-405 | 59 | - |
| Assessment | `ASSESSMENT_NEWBORN` | never coded | 526-529 | 60 | - |
| Plan | `PLAN_NEWBORN` | never coded | 526-529 | 61 | - |

Android's `NEWBORN_PULSE_MIN/MAX` (30-250) belongs to no field and is not ported. The Stage 4 save checks (`ValidateStage3Fields`) are not ported yet: only their ranges, as data.

### The visit risk score

`computeVisitRisk(latest, cervixReadings, stage3Started, now, score?)` is Android's `VisitAlertProcessor` (24-60) over `RiskConcepts.ALL_RISK_CONCEPTS` = Stage 1/2 + woman + newborn:

- **What it counts:** every field of `ALL_RISK_MAP` (the union of both maps, one row per concept: 39; `ALL_RISK_FIELD_IDS`). Other fields are ignored.
- **Each obs:** a comment that is `R` after Kotlin `trim().uppercase()` (`AlertScoreCalculator.calculateUpdated` 26-36) adds its row's weight (`RISK_SCORE.redObs` = 1); anything else adds 0. Assessment and Plan are counted for parity but never carry a code, so they add 0.
- **BP:** Systolic and Diastolic together add at most one weight (the group's highest), in every stage.
- **Cervix:** until Stage 4 starts (`stage3Started`: a `Stage3_Hour1_1` card exists, Android `isStage3Started`), add 2 when the latest Cervix value has lasted its limit (9 cm 2 h, 8 cm 2.5 h, 7 cm 3 h, 6 cm 5 h, 5 cm 6 h), counted from the first card of the unbroken run of that value.
- **`latest`** is one obs per concept, the newest of **Android's stage-scoped read** (`ObsDAO.getLatestObsByVisitAndConcepts` 1374-1469; mobile `obsRepo.getLatestObsByVisitAndConcepts` ports it): when the visit's newest Stage card is a `Stage3_*` card, only Stage3 cards and Stage3 SOS cards are read; otherwise only Stage 1/2 cards and their SOS cards. Rows with a blank comment or value are skipped. So the mother's pulse, BP and temperature (shared concepts) count once, from the current phase only: after delivery a red Stage 1 value no longer counts, and a red Stage 1 diastolic never pairs with a postpartum systolic. A field given twice counts once (its first entry).
- `formatVisitRisk(score)` gives the `VISIT_RISK` text as Java writes a double (`3.0`). Android recomputes it after every partogram save. The older weighted formula (`RiskWeightConfig`, Y = 0.5) is dead code in Android and is not ported. The patient-list order built on the score belongs to the Home screen and is not ported yet.

**Changed 2026-12-14 (all additive for callers):** `RiskObs.fieldId` widened to `RiskFieldId` (Stage 1/2 or Stage 4 field); Stage 4 fields and Assessment now count; a duplicated field counts once; the comment is trimmed as Kotlin does (no-break spaces stripped, other control characters kept), where it used Java's `trim`. `RISK_FIELD_IDS` is unchanged (the Stage 1/2 fields).

**For the app, once Stage 4 capture exists:** read the latest obs for `ALL_RISK_FIELD_IDS.map(getRiskConceptKey)` instead of `RISK_FIELD_IDS`, and map each concept back to its field with the same pairs (the mother's shared concepts map to the Stage 1/2 ids). The 17 new concept uuids are in mobile `core/db/constants/obs.ts`. Store each Stage 4 value's `getPostpartumAlertCode` in `obs.comment`. Nothing else changes.

**Deviations from Android (Stage 4 coding):**

| Android | Here | Why |
|---|---|---|
| `org.json` is lenient: single quotes, unquoted keys, text after the object | Strict JSON: such a value is "not yes" (`'G'`) | Android writes the JSON with `JSONObject.toString()`, always strict |
| `Integer.parseInt` reads non-ASCII Unicode digits (`١٢٠`) | No code (`''`) | No writer stores them (data in the DB is English only) |
| `Double.parseDouble` reads hexadecimal floats (`0x1p6`) | No code (`''`) | No writer stores them |

**Open points (need a decision):**
- **Stage 4 numbers are Android-fixed.** No client profile and no server override for `POSTPARTUM_ALERT_THRESHOLDS` / `POSTPARTUM_VALIDATION_RANGES` yet: the config resolver in `@ezazi/services` runs only for the Stage 1/2 screens (`MONITORING_STAGES`), Stage 4's config screen is sectioned (`stage4.womanMonitoring.*`), and the mother's pulse/BP/temperature are shared with Stage 1/2. Decide whether a client's Stage 1/2 pulse/BP/temperature bound also applies after delivery before adding the layer.
- The Stage 4 save checks (`ValidateStage3Fields`) and the Stage 4 fields themselves are not ported.

## End Stage 1

`STAGE1_OUTCOMES` lists Android's six choices in dialog order. `decideEndStage1(outcome, details, now)` returns what one choice writes (Android `ReferTypeHelper`, `VisitCompletionHelper`):

- **Move to Stage 2** → `startStage2` with `getStageStart('stage2')`: Stage 2's first card, NORMAL marker, Decision Pending cleared.
- **Refer to other Hospital, Self discharge, Shift to C-Section, Refer to ICU** → `completeVisit`: a VISIT_COMPLETE encounter dated two minutes back, with REFER_TYPE; "Refer to other Hospital" adds the hospital, doctor and note obs that were typed.
- **Mother Death** → `completeVisit` with MOTHER_DECEASED_FLAG `YES` then the reason, or `reasonRequired` when the reason is empty.

The app also sets the visit end date and marks the visit read, as Android does.

**Deviation:** REFER_TYPE stores the English label whatever the phone's language (decided 2026-10-23); Android stores the label in the UI language.

## How an app uses it (mobile)

The app owns storage, notifications and timing. For each active visit on each monitor tick:

| Result of `decideNextStep` | Mobile does (one `transact`, see `apps/mobile/DB_CONVENTIONS.md`) |
|---|---|
| `createCard` | Write the card (`encounter_time`, `privacynotice_value`), then the `ENCOUNTER_TYPE` obs with `step.marker`. If any card was created this tick: one "Time to collect the History data!" notification + sound |
| `markDecisionPending` | Only if DECISION_PENDING is not already `'true'`: set it, and mark the visit dirty |
| `preSync` | Start a background sync, once sync exists |
| `wait`, `notMonitored`, `invalidTime` | Nothing |

The web app only reads, for example `getUpcomingStep` for "next card due" and `getCardLayout` to show a card.

## Not yet included

- Stage 4 (postpartum) cards and fields (SOS labels for Stage 4 are ready, the first Stage 3 card comes from `getPostpartumStart`, and its alert codes, risk map and ranges are above);
- Stage 3 (Delivery Details) is included above; not yet: reading a saved delivery back (the report and edit), the Stage 3 card schedule (Hour1_2 … Hour4_1) and `ValidateStage3Fields` for those later cards;
- Stage 4 validation (the ranges are data in `POSTPARTUM_VALIDATION_RANGES`; the save checks are not ported);
- the patient-list order built on the risk score (Home screen);
- Assessment / Plan note rules (non-empty, add-only, timestamped when added) and the free-text filter on medicine inputs;
- administering a doctor's prescription (`*_PRESCRIBED`) into a card;
- the prolonged-labour warning (Stage 1 ≥ 12 h / 10 h, Stage 2 ≥ 3 h / 2 h, by parity);
- the range hint shown on the first keystroke (UI: use `getRangeFor`).

## Commands

```
npx tsc --noEmit && npx eslint "src/**/*.ts" && npx vitest run
```
