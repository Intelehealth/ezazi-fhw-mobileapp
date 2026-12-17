# Clinical Rules Package: analysis report

> **Status:** analysis done, decisions pending · **Date:** 2026-10-13 · **Package:** `packages/clinical-rules` (`@ezazi/clinical-rules`), shared by mobile and web
>
> **Sources:**
> - Android (what we must match): `elcg-fhw-mobileapp` @ `ezazi_sprint_47_whitelabel_master`, commit `8185b00`.
> - Revamp guidelines: `ezazi-fhw-mobileapp` @ `development_master`, commit `2f21aad`.
>
> **Detailed proof** for every point (Android file and line numbers): [`clinical-rules-analysis/`](clinical-rules-analysis/), appendices A–G. Appendix F is a line-by-line check of Stage 1, Stage 2 and Stage 4 card generation (2026-10-14).
>
> **⚠ Read [appendix G](clinical-rules-analysis/G_development_master_rules.md) first.** `development_master` @ `c596957` (Arpan's DB layer) changes parts of this report: uuids now live only in `core/db/constants/`, the package must use names and constant keys, and 8 questions for Arpan are listed there.

## How to read this report

The report follows the five items in the planning brief, in the same order. Each item has five parts:

| Part | Meaning |
|---|---|
| **1. Description** | What Android does today, in plain words |
| **2. What is fine** | Behaviour we keep as it is in the new package |
| **3. Gaps** | Bugs, risks or missing rules found in Android |
| **4. Enhancements** | What the shared package can do better |
| **5. Decisions needed** | Questions the team must answer before development |

**Stage numbering.** This report uses the **new app's** stage numbers.

| New app | What it is | Android name |
|---|---|---|
| Stage 1 | First stage of labour | `Stage1_*` cards |
| Stage 2 | Second stage of labour | `Stage2_*` cards |
| Stage 3 | Delivery form (filled once) | `DELIVERY_OUTCOME_STAGE3` |
| Stage 4 | Postpartum monitoring | **`Stage3_*` cards** (Android calls this "Stage 3") |

The `Stage3_*` names stay unchanged in the data because the server and the web app use them.

---

## Item 1: Stage-wise card generation (Stages 1, 2 and 4)

> Verified line by line for each stage in [appendix F](clinical-rules-analysis/F_stage_card_generation_verified.md), with exact card timelines, start paths and gaps per stage.

### 1. Description

A **card** is an encounter that the nurse fills with observations. Android creates cards automatically.

- **How it runs:** a background service checks every **1 minute**. For each active visit it looks at the **latest card**. If enough time has passed, it creates the **next card**. If the stage's last card is done, it sets **Decision Pending**.
- **Which visits get cards (eligibility):**
  - the visit is not voided and not ended;
  - the visit has no "Visit Complete" encounter;
  - the logged-in nurse is the visit holder (only the holder's device makes cards).
- **Total active time per stage:**

| Stage | Cards | Gap between cards | Last card | Total time | After the last card |
|---|---|---|---|---|---|
| Stage 1 | 30 (`Stage1_Hour1_1` → `Stage1_Hour15_2`) | 30 min | `Stage1_Hour15_2` | **15 hours** | Decision Pending |
| Stage 2 | 20 (`Stage2_Hour1_1` → `Stage2_Hour5_4`) | 15 min | `Stage2_Hour5_4` | **5 hours** | Decision Pending |
| Stage 4 | 8 (`Stage3_Hour1_1` → `Stage3_Hour4_1`) | 15 min (hour 1), 30 min (hour 2), 60 min (hours 3–4) | `Stage3_Hour4_1` | **4 hours** | Decision Pending |

- **How each stage starts.** The first card of a stage is created by a user action, never by the timer:

| Stage | User action | First card |
|---|---|---|
| Stage 1 | Admission saved (Nepal: "new visit" on Patient Detail) | `Stage1_Hour1_1` |
| Stage 2 | "End Stage 1" → "Move to Stage 2" | `Stage2_Hour1_1` |
| Stage 4 | "End Stage 2" → delivery form saved | `Stage3_Hour1_1` |

- **When a card is created:**
  - it gets the time it was created (UTC, `yyyy-MM-dd HH:mm:ss`) and an obs `ENCOUNTER_TYPE = NORMAL`;
  - the nurse gets one notification, "Time to collect the History data!", with a sound.

### 2. What is fine (keep)

- The card names, counts, gaps and stage limits in the table above.
- Card time is always UTC `yyyy-MM-dd HH:mm:ss`. The server expects this.
- **No backfill.** If the phone was off for 3 hours, only one card is created when it comes back, and the next gap counts from that card. The name sequence never skips.
- The timer never moves a visit to the next stage. Only the nurse does.
- Decision Pending is set at the end instead of closing the visit. This is a confirmed product rule (Android `questions` file).
- Only the visit holder's device creates cards. The web app never creates cards.

### 3. Gaps

| # | Gap | Effect |
|---|---|---|
| 1.1 | "Latest card" is found by excluding 3 encounter types. Any other encounter (delivery form, a visit note from the server) can become "latest". | **Card creation stops for that visit, with no error.** |
| 1.2 | Card type uuids are looked up in a table that Android fills **only on first install**. Upgraded phones can miss the Stage 4 rows. | The first Stage 4 card fails, and Decision Pending is set by mistake. |
| 1.3 | The RN seed has the wrong uuid for `Stage3_Hour4_1` (`…cf7f8`; Android uses `…c7f88`). | The last Stage 4 card would sync with the wrong type. |
| 1.4 | Stage starts are not saved as one unit (not "atomic"). Examples: the delivery form resets Decision Pending even when the Stage 4 card failed; "End Stage 1" saves the obs before the card, so a double tap leaves an orphan obs. | Broken or half-saved data. |
| 1.5 | Decision Pending is only **updated**, never created. A visit without that attribute row never gets the flag. | The visit stays open with no alert. |
| 1.6 | A bad card time behaves differently by stage: Stage 1/2 visits stop forever; Stage 4 creates a new card every minute. | Wrong card counts. |
| 1.7 | "Mother deceased + labour completed" still starts Stage 4 cards. | Cards nobody can fill. |
| 1.8 | One notification for all visits, without the patient name. No notification at all when Decision Pending is reached. | The nurse may not know which patient needs attention. |
| 1.9 | Android's timer stops after 30 days, runs on the main thread and is not aligned to the minute. The service is not restarted if Android kills it (`START_NOT_STICKY`). | Not a concern for RN (it uses an AlarmManager chain), but noted. |
| 1.10 | The Nepal "new visit" path writes the visit and first card one by one (no transaction), and that screen has no "already has an open visit" check. | A failure can leave a visit with no first card, so it never gets any cards. |
| 1.11 | "End Stage 2 → Labour completed" writes nothing until the delivery form is saved. Until then the latest card is still a Stage 2 card. | Stage 2 cards keep coming (or Decision Pending is set) while the form is open or after it is cancelled. |
| 1.12 | The first Stage 1 card has no `NORMAL` obs, while first Stage 2 and Stage 4 cards do. | Harmless today (a missing value is read as normal), but it is inconsistent. |

The existing [`LABOUR_CARD_GENERATION_PLAN.md`](LABOUR_CARD_GENERATION_PLAN.md) was written against the older commit and needs **12 corrections**. For example, the first Stage 4 card now **does** write a `NORMAL` obs, and Nepal starts Stage 1 from a different screen. The full list is in appendix A §0.

### 4. Enhancements

- **One table of all 58 cards** in the package: name, uuid, stage, gap, and whether it is the last card. The generator, the Timeline, the print screens and both apps all use it. This fixes 1.2 and 1.3.
- **Pure functions with the time passed in**, for example `decide(latestCard, now)` → create next / set Decision Pending / pre-sync / nothing. Easy to test without waiting 15 hours.
- **`nextCardDueAt()` and `decisionPendingAt()`**, so the UI can show "next card in 12 min".
- **Find "latest card" from a list of the 58 card types** (an allow-list). Same result in normal cases, and it fixes 1.1.
- Stage starts that are atomic and safe to repeat (fixes 1.4), and an upsert for Decision Pending (fixes 1.5).

### 5. Decisions needed

- **D1:** Use an allow-list for "latest card" (fix 1.1)? *Proposed: yes.*
- **D2:** Keep card uuids in a static table inside the package and generate the RN seed from it? *Proposed: yes.*
- **D3:** Confirm the correct `Stage3_Hour4_1` uuid with the backend. *Proposed: Android's `…c7f88`.*
- **D4:** Should "Mother deceased" stop Stage 4 cards? *Product.*

---

## Item 2: Partogram constants and field population

### 1. Description

- **Where fields are defined:** in Java. `PartogramConstants.java` (854 lines) builds every field in code: label, concept uuid, input type (a letter code `A`–`J`), options and stored values, and **five flags** that say which cards show the field.
- **Field counts:**

| Stage | Fields | Sections |
|---|---|---|
| Stage 1 | 26 | Supportive care, Baby, Woman, Labour progress, Medication, Shared decision making |
| Stage 2 | 26 | Same fields. Only Cervix differs: options are "Pushing" or "10" |
| Stage 3 (delivery form) | 19 + 4 conditional inputs | Delivery, Placenta, Newborn. Filled once, cannot be edited |
| Stage 4 | 25 (12 mother, 13 newborn) | Newborn section shown only for a live birth |

- **Filling a card (field population):**
  - a **new card always starts empty**; nothing is copied from the previous card;
  - when a saved card is opened again, saved values are matched back to fields **by concept uuid**;
  - Oxytocin, IV fluids and Medicine default to "No" and save a "No" value on every card;
  - complex fields are saved in special text formats: oxytocin and IV as JSON, each medicine as a `|`-separated text, complications as JSON.

### 2. What is fine (keep)

- All concept uuids. The server data depends on them.
- All **stored values** (`Y`/`N`/`D`, `M+++`, `Negative`, `P2+`, `Not yet breastfed`, and so on). Labels can change; stored values must not.
- The special formats for oxytocin, IV, medicine and complications. The server and the web partogram read them.
- The newborn section shown only for a live birth.
- No copying of values from the previous card (Android does none).

### 3. Gaps

| # | Gap | Effect |
|---|---|---|
| 2.1 | **Labels are hard-coded English** in Java. No translations, and no Nepali folder at all. | Every label needs a new i18n key in the new app. |
| 2.2 | The same labels are written in **5 places** (capture, enum, alert engine, LCG print, postpartum print), and the alert engine finds fields **by English label**. | One label change breaks alerts (see the amniotic-fluid bug in Item 5). |
| 2.3 | **One concept uuid is used for two meanings:** Companion = Height; Assessment = Medical Advice; Plan = Additional Comments; Birth Outcome = Requested Tests. | Server reports by concept mix them up. Keep the uuids, but the new code must never identify a field by concept alone. |
| 2.4 | Temperature is entered in °F but saved under a concept named "Temperature (C)". | Unit confusion on the server side. |
| 2.5 | **The delivery form saves English display text as data** (for example `"Stillbirth-Fresh"`, `"Other - <text>"`). | If labels are translated, the saved data changes language. |
| 2.6 | Congenital anomaly is saved as broken JSON (duplicate key, no escaping). | Hard to read reliably. |
| 2.7 | Dead fields: Birth Outcome, Initials, and 4 unused type codes. Supervisor Doctor is never printed. Two uuids are missing from `UuidDictionary`. | Do not port the dead parts. |

### 4. Enhancements

- **Store the field definitions as typed TypeScript data** (recommended format, compared below):

| Format | Result |
|---|---|
| JSON files | Easy to read, but TypeScript loses exact field ids and option values, so typos are not caught. |
| Java-style builder code (as Android) | Mixes data and logic. This is the current problem. |
| **TypeScript data (`as const`)** | **Recommended.** Exact types in both apps, typos caught at compile time, no build step. A JSON copy can be generated later if the server needs one. |

- Each field gets a **stable id** (for example `baselineFhr`). The **label is an i18n key**, and the **stored value stays the Android code**.
- ~~All concept uuids live in one file (`concepts.ts`)~~ **Superseded (appendix G):** the package holds no uuids. Fields name their concept by the constant name (`conceptKey`); uuids live only in mobile's `core/db/constants/obs.ts`.
- Print data sits with each field (LCG row, alert legend text), so print and capture never disagree.
- A test checks the config: each concept is defined once, option values are unique, and every label key exists in en/hi/ne.
- Encode and decode helpers for the special formats, with readers that also accept the old broken formats.

### 5. Decisions needed

- **D5:** Approve TypeScript data as the format for field definitions? *Proposed: yes.*
- **D6:** Keep saving English text for the delivery form (parity), generated from the config, never from a translated label? *Proposed: yes.*
- **D7:** Keep the three "No" obs saved on every card for medication? *Proposed: yes, unless backend reports do not need them.*

---

## Item 3: Encounter scheduling rules

### 1. Description

Two things are scheduled: **when cards come**, and **which fields each card shows**.

**When cards come:**

| Stage | Schedule |
|---|---|
| Stage 1 | Every **30 min**, 2 cards per hour: `_1` = hourly card, `_2` = half-hour card |
| Stage 2 | Every **15 min**, 4 cards per hour: `_1` = hourly card, `_2` to `_4` = 15-minute cards |
| Stage 4 | Hour 1 every **15 min** (4 cards), hour 2 every **30 min** (2 cards), hours 3 and 4 every **60 min** (1 card each) |

Card times from the first card (T0), if nothing is delayed:
- Stage 1: T0, +30, +60 … +14 h 30 min
- Stage 2: T0, +15, +30 … +4 h 45 min
- Stage 4: T0, +15, +30, +45, +60, +90, +120, +180 min, then Decision Pending at +240

**Which fields each card shows:**

| Fields | Stage 1 hourly (`_1`) | Stage 1 half-hour (`_2`) | Stage 1 four-hourly (H1, H5, H9, H13 `_1`) | Stage 2 hourly (`_1`) | Stage 2 15-min (`_2`–`_4`) | `Stage2_Hour2_2` | Stage 4 |
|---|---|---|---|---|---|---|---|
| Supportive care (companion, pain relief, oral fluid, posture) | ✔ | – | ✔ | ✔ | – | – | – |
| Baby heart rate, deceleration, contractions, duration | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | – |
| Vitals (pulse, BP, temperature), urine, amniotic fluid, fetal position, caput, moulding | – | – | ✔ | – | – | ✔ | – |
| Cervix, descent | – | – | ✔ | ✔ | ✔ | ✔ | – |
| Medication, assessment, plan, supervisor doctor | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | – |
| Mother monitoring (12 fields) | | | | | | | ✔ every card |
| Newborn monitoring (13 fields) | | | | | | | ✔ every card, live birth only |

**How Stages 1/2 and Stage 4 differ:**
- Stages 1 and 2 share the same fields; only the gap and the field mix per card differ.
- Stage 4 has its own fields, shows **all** of them on every card, and lasts 4 hours.

**Editing:**
- Only the **newest card** can be filled.
- An older empty card is marked **"Missed"**. Android writes this "missed" obs when the Timeline screen shows the card.

### 2. What is fine (keep)

- The gaps and the 4-hour Stage 4 window.
- The field mix per card type (hourly, half-hour, 15-minute).
- Four-hourly vitals and cervix exam in Stage 1 (cards H1, H5, H9, H13). This matches the WHO Labour Care Guide.
- A card can be edited until the next card arrives. This is a confirmed product rule.

### 3. Gaps

| # | Gap | Effect |
|---|---|---|
| 3.1 | In Stage 2, vitals appear **only on `Stage2_Hour2_2`** (about 75 min in), hard-coded with no reason given. | Possibly a clinical gap. Needs confirmation. |
| 3.2 | The four-hourly cards are chosen **by card name, not by time**. With delays, "H5" can come long after 4 hours, and an SOS exam does not reset it. | The exam schedule can drift. |
| 3.3 | **"Missed" is written by the Timeline screen**, not by the scheduler. If nobody opens the Timeline, nothing is marked missed. Any viewer writes it. | Screens must not write data in the new app. |
| 3.4 | Saving a card after the next card already exists is not blocked. | The card can be both "missed" and "filled". |
| 3.5 | Postpartum print column labels say +1h15, +1h45, +2h45, +3h45, but cards really come at +60, +90, +120, +180. | Print does not match the data. |
| 3.6 | Postpartum cards start when the delivery form is **saved**, not at the delivery time. | Monitoring may start late. |
| 3.7 | "Five hour" in the Android code actually means **every 4 hours**. | Naming only. |

### 4. Enhancements

- **One function `fieldsForCard(cardName, isSos, liveBirth)`** returns the field list, tested against the table above.
- Each field's schedule is written in its definition (Item 2), instead of 5 flags plus a hard-coded name list.
- **`cardStatus()`** returns completed / missed / due now / upcoming as a pure function. The data layer writes the "missed" obs, not the screen.
- **One table of time offsets** shared by the generator and the print screens (fixes 3.5).
- The UI can show "Exam due" on four-hourly cards.

### 5. Decisions needed

- **D8:** Is `Stage2_Hour2_2` correct as the only Stage 2 vitals card? *Clinical.*
- **D9:** Choose four-hourly exam cards by card name (Android) or by elapsed time? *Proposed: keep card name for now.*
- **D10:** When to write the "missed" obs: when the Timeline loads (Android) or when the next card is created? *Developers + backend.*
- **D11:** Start postpartum cards from the delivery time or from the form-save time, and fix the print labels? *Clinical + web.*

---

## Item 4: SOS encounter generation

### 1. Description

- **What SOS is:** an **extra card on demand**, for data the nurse wants to record between scheduled cards. It is not an emergency alert (Android `Issues` file).
- **Where:** one SOS button on the Timeline, confirmed by a dialog. It works the same way in **Stages 1, 2 and 4**.
- **When it is allowed:**
  - hidden after the visit is complete;
  - disabled for anyone who is not the visit holder;
  - no other limit (no maximum count, no Decision Pending check, works offline).
- **What it saves:**
  - an encounter of type `LCG_SOS`;
  - one obs `SOS_STAGE_HOUR` with value `Stage{X}_Hour{Y}_SOS{n}`, where:
    - X = the stage of the latest regular card (Stage 4 uses `3`, the Android name);
    - Y = the hour of the latest regular card;
    - n = 1, 2, 3 … counted again for each stage and hour.
- **What fields it shows:**
  - Stages 1/2: **all** fields of the stage, including the four-hourly ones;
  - Stage 4: the same as a regular Stage 4 card.
- **Effect on the rest:**
  - it does **not** change the card schedule;
  - it **is** counted in the risk score, the prescription screen and the home list;
  - it adds a red "SOS" column in the Labour Care Guide and the postpartum print.

### 2. What is fine (keep)

- One shared SOS mechanism for all three stages; only the field set differs by stage.
- The encounter type, the obs and the `Stage{X}_Hour{Y}_SOS{n}` format. The server and web read them.
- SOS does not change the regular card schedule.
- SOS readings count in alerts and the risk score.
- The numbering is stored in the data, so it survives an app restart.

### 3. Gaps

| # | Gap | Effect |
|---|---|---|
| 4.1 | **Raising SOS marks the current empty card as "Missed" forever**, because only the newest card can be filled and SOS becomes the newest. | The nurse loses the regular card. |
| 4.2 | SOS is allowed during Decision Pending, but the SOS card is marked "Missed" at once. | The button works, but the card cannot be filled. |
| 4.3 | SOS saves the **previous card's nurse**, not the logged-in nurse. | Wrong nurse after a shift change. |
| 4.4 | The encounter and obs are saved separately (not atomic). | If the obs fails, the SOS breaks, and the app can crash. |
| 4.5 | Two SOS in the same second can get the same number. | Duplicate SOS labels. |
| 4.6 | If the delivery form is the latest encounter, SOS does nothing and shows no message. | Silent failure. |

### 4. Enhancements

- Shared functions in the package:
  - `canRaiseSos()` returns "yes", or "no" plus a reason the UI can show;
  - `nextSosLabel()` numbers safely (no duplicates);
  - `formatSosLabel()` / `parseSosLabel()`;
  - `sosFieldSet(stage)`;
  - `buildSosEncounter()` with the logged-in nurse, saved as one unit.
- Each card can be filled during its own time window, not "newest only" (fixes 4.1).
- Show "SOS 2 · Hour 3" on the Timeline card; Android has the data but does not show it.

### 5. Decisions needed

- **D12:** Should raising an SOS mark the current card as missed (Android) or not? *Product. Proposed: not.*
- **D13:** Allow SOS during Decision Pending? *Product. Proposed: block it and show the reason.*
- **D14:** Should an SOS in Stages 1/2 show **all** fields (Android) or fewer? *Clinical. Proposed: keep all.*

---

## Item 5: Clinical validation rules

### 1. Description

Android checks values in three ways:
- **Input limits while typing:** the number of digits and decimals.
- **Checks on save** that block the save. They show **only the first error**.
- **Hint toasts** with the range. They appear on the first keystroke whatever the value, so they are hints, not checks.

**Ranges that block the save:**

| Field | Stages | Allowed range |
|---|---|---|
| Baby heart rate (baseline FHR) | 1, 2 | 90–220 |
| Contraction duration (seconds) | 1, 2 | 0–100 |
| Contractions per 10 min | 1, 2 | 0–9 (input limit only) |
| Pulse | 1, 2, 4 | 30–250 |
| Systolic BP | 1, 2, 4 | 30–300 |
| Diastolic BP | 1, 2, 4 | 20–180, and lower than systolic |
| Temperature (°F) | 1, 2, 4 | 89.6–109.0 |
| Mother respiratory rate | 4 | 10–80 |
| Blood loss (ml) | 4 | 0–3000 |
| Newborn respiratory rate / SpO2 / temperature | 4 (live birth) | 10–98 / 30–100 / 89.6–109.0 |
| Ongoing complications | 4 | "Yes" needs at least 1 option; "Other" needs text |
| Oxytocin / IV fluids | 1, 2 | If "Yes": strength 1–10, rate 5–60 drops/min, status required |
| Medicine | 1, 2 | If "Yes": at least 1 complete medicine |
| Delivery form | 3 | Delivery time before now and after active-labour time; placenta time after delivery time; Apgar 0–10 |
| Admission | – | Admission date within the last 10 days; births ≤ 15; miscarriages ≤ 8; gravida ≤ 20; active labour within the last 15 h; LMP within the last 44 weeks. **Warning only:** births + miscarriages > age − 12 |

**Alerts (related).** After a save, each value gets an alert colour, G (normal) or R (alert), stored with the obs. The red alerts add up to the visit **risk score**.
- Stages 1/2 follow the WHO Labour Care Guide (for example FHR < 110 or ≥ 160).
- Stage 4 uses app-specific limits (for example blood loss ≥ 500 ml).

### 2. What is fine (keep)

- The ranges the code actually uses (the table above).
- Diastolic must be lower than systolic.
- The conditional rules: "Yes" needs details; "Other" needs text.
- The Stage 1/2 alert limits. They match the WHO Labour Care Guide, except the two gaps below.
- The alert codes G / R saved with each obs, kept exactly the same so web and old phones still work.

### 3. Gaps

| # | Gap | Effect |
|---|---|---|
| 5.1 | **Three sets of ranges disagree:** the code, the comments next to it, and an old unused set (for example pulse: 30–250 in the code, 40–200 in the comment). | Unclear which range is correct. |
| 5.2 | Diastolic without systolic: allowed in Stages 1/2, blocked in Stage 4. | Inconsistent. |
| 5.3 | Typing only "." or "98," in Temperature **crashes the save**. | App crash. |
| 5.4 | Hindi or Nepali digits and decimal commas are not handled. | Saves fail, or non-ASCII numbers reach the server. |
| 5.5 | Newborn fields show the **mother's** range hints (same label, matched by name). | Wrong guidance to the nurse. |
| 5.6 | No validation message is translated. | English only. |
| 5.7 | **Amniotic fluid alert never turns red**: the alert engine looks for the label "Amniotic fluid meconium", but the field is called "Amniotic Fluid". | A missed clinical alert. |
| 5.8 | The **second-stage duration** rule (≥ 3 h first baby, ≥ 2 h otherwise) is only a dialog when the Timeline opens. It is not in the alert colour or the risk score. | Weak WHO alert. |
| 5.9 | Not checked at all: cervix going backwards, descent order, birth weight range, stillbirth type. Placenta time fails across midnight (23:50 → 00:10 is rejected). | Bad data can be saved. |
| 5.10 | Blood loss: the complication label says ≥ 300 ml, the alert uses ≥ 500 ml. | Clinical mismatch. |

### 4. Enhancements

- Each rule is written **once**, as data in the field definition (Item 2), and used by both apps.
- Shared functions:
  - `validateField()` and `validateForm()`, with an option to show all errors at once or only the first (as Android does);
  - `normalizeNumber()` accepts local digits and commas and always stores plain digits with "." (fixes 5.3 and 5.4).
- **Errors are i18n keys plus numbers.** Each app shows them in its own language (fixes 5.6).
- **No zod inside the package**, because mobile uses zod 4 and web uses zod 3. Each app wraps the shared rules in its own form schema in about 10 lines.
- Warnings (such as the parity check) stay separate from errors, so the screen can ask for confirmation.
- Test tables built from Android's behaviour run in CI, so the new app is proven to match.
- Alert colours and the risk score move into the package later, from the same field definitions.

### 5. Decisions needed

- **D15:** Which range set is correct? *Clinical. Proposed: keep the code values.*
- **D16:** Make "diastolic needs systolic" a rule in every stage? *Proposed: yes.*
- **D17:** Fix the amniotic-fluid alert (5.7)? *Clinical. Proposed: yes.*
- **D18:** Add second-stage duration to alerts and the risk score (5.8)? *Clinical.*
- **D19:** Add the missing checks in 5.9, as warnings first? *Clinical.*
- **D20:** Blood loss limit: 300 or 500 ml? *Clinical.*
- **D21:** Include alerts and the risk score in this package (as a later step)? *Proposed: yes.*

---

## Package architecture (summary)

- **Location:** `packages/clinical-rules`. It is the only place both the background card engine (`core/services`) and the screens (`features/*`) may import from.
- **Rules:**
  - pure TypeScript, no runtime libraries (no zod, no date library);
  - no database, no clock, no React; labels are i18n keys, with Android's English text kept as reference (`androidLabel`);
  - the same rules for every client (India and Nepal), as ARCHITECTURE_RULES §7 requires.
- **Same setup as the existing packages:** `main` points to `src/index.ts`; scripts `build`, `lint`, `typecheck`, `test` (vitest), `test:cov`, `clean`; tests in `__tests__` folders; relative imports only; ES2020 code only.
- **The package decides; the apps save.** It returns plain data ("create this encounter with these obs"). Mobile saves it through its repositories; web reads only.

```
packages/clinical-rules/src/
├── core/        time (UTC format), number cleaning
├── (superseded) no concepts/ folder: uuids stay in mobile's core/db/constants (appendix G)
├── stages/      stage ids, Stage 4 ↔ "Stage3" name mapping, current stage
├── schedule/    card table, decide(), next due time, card status, stage starts   ← Items 1 and 3
├── fields/      field definitions per stage, fieldsForCard(), save formats       ← Items 2 and 3
├── validation/  validateField(), validateForm(), cross-field rules               ← Item 5
├── sos/         canRaiseSos(), SOS label, SOS encounter                           ← Item 4
└── alerts/      alert colour, risk score (later step)
```

- **Stage model:** today there are four different stage models (web `1|2|3`, mobile UI `stage1|stage2|delivery|earlyPostpartum`, Android `Stage1/2/3` names, old prototype `1|2`). The package defines one, plus a mapping. **D22:** agree the stage ids.

## Repo items to fix before development

| # | Item | What to do |
|---|---|---|
| R1 | The lockfile is missing two web packages, so mobile CI is probably failing. It also has an old `clinical-rules` entry. | Agree with the web developer, then regenerate it |
| R2 | An old local `packages/clinical-rules` folder holds only `node_modules` and logs | Delete it before creating the package |
| R3 | The existing packages use vitest 2, and coverage crashes with the installed coverage tool (v3) | **D23:** use vitest 2 (like the others) or 3 (coverage works) |
| R4 | Any push to `packages/**` on `development_master` redeploys the production web app | Be careful when merging |
| R5 | The package must be added to `apps/mobile/package.json`, or CI will not run its tests | Do it in the first commit |

## Development order (after decisions)

1. Package setup (and R1–R5).
2. Time and number helpers, concepts, the 58-card table.
3. Schedule: `decide()`, due times, card status, stage starts (Items 1 and 3).
4. Field definitions and `fieldsForCard()` (Items 2 and 3).
5. Validation (Item 5).
6. SOS (Item 4).
7. Alerts and risk score (if D21 is approved).
8. Connect to the mobile app through `LABOUR_CARD_GENERATION_PLAN.md`, after it is updated with the 12 corrections.

## All decisions in one list

| # | Decision | Item | Who |
|---|---|---|---|
| D1 | Allow-list for "latest card" | 1 | Developers |
| D2 | Card uuids in a static package table | 1 | Developers |
| D3 | Correct `Stage3_Hour4_1` uuid | 1 | Backend |
| D4 | Stop Stage 4 cards when the mother is deceased | 1 | Product |
| D5 | TypeScript data for field definitions | 2 | Developers |
| D6 | Keep English stored values for the delivery form | 2 | Developers + backend |
| D7 | Keep "No" obs for medication | 2 | Developers + backend |
| D8 | `Stage2_Hour2_2` as the only Stage 2 vitals card | 3 | Clinical |
| D9 | Four-hourly exam by card name or by time | 3 | Clinical |
| D10 | When to write "missed" | 3 | Developers + backend |
| D11 | Postpartum start time and print labels | 3 | Clinical + web |
| D12 | SOS marks the current card missed? | 4 | Product |
| D13 | SOS during Decision Pending | 4 | Product |
| D14 | SOS field set | 4 | Clinical |
| D15 | Correct range set | 5 | Clinical |
| D16 | Diastolic needs systolic everywhere | 5 | Clinical |
| D17 | Fix amniotic-fluid alert | 5 | Clinical |
| D18 | Second-stage duration alert | 5 | Clinical |
| D19 | Missing checks as warnings | 5 | Clinical |
| D20 | Blood loss 300 or 500 ml | 5 | Clinical |
| D21 | Alerts and risk score in the package | 5 | Team |
| D22 | Stage ids | Architecture | Developers |
| D23 | vitest version | Repo | Developers |
