# H. Partogram fields (`PartogramConstants`) in `@ezazi/clinical-rules`: analysis and plan

> **Status:** plan, waiting for decisions · **Date:** 2026-10-14
> **Sources:** Android `elcg-fhw-mobileapp` @ `8185b00` (`partogram/PartogramConstants.java` read directly, plus appendix B); RN `development_master` @ `c596957` (Arpan's DB layer, `ARCHITECTURE_RULES.md`, `DB_CONVENTIONS.md`).
> **Scope:** the field definitions of the partogram cards, which card shows which field, and the validation ranges. New requirement: **validation ranges can differ per client.**

---

## 1. Did Arpan set anything for this data?

He did not define fields, options, schedules or ranges. His work sets **five rules this data must respect**:

| # | Arpan's rule (file) | Effect on the field definitions |
|---|---|---|
| 1 | Concept uuids live only in `apps/mobile/src/core/db/constants/obs.ts`; eslint bans uuid literals anywhere else in `src/` (`.eslintrc.cjs`, DB_CONVENTIONS §5, §8) | The package holds **no uuids**. A field names its concept by Arpan's **constant name** (`conceptKey: 'BASELINE_FHR'`), and mobile resolves it with `obsConcepts[conceptKey]` |
| 2 | Not all concepts exist yet: **2 Stage 1/2 concepts are missing** (Urine Acetone `968f9bc2…`, Supervisor Doctor `7a9cb7bc…`), plus 17 Stage 4 and 15 delivery-form concepts | Arpan (or we, with his agreement) adds them to `obs.ts` before mobile can use those fields |
| 3 | `tbl_obs.comment` is the alert code and is never overwritten (DB_CONVENTIONS §3) | Alerts are a later phase. Normal readings must store `'G'` (open question A1) |
| 4 | Editing = writing a new obs; reads take the newest per concept (DB_CONVENTIONS §3, §9) | Field population = "newest obs per concept for this card". No update-in-place |
| 5 | Stored values must match the server data | Option **values** stay byte-identical to Android (`Y`/`N`/`D`, `M+++`, `Negative`, `P2+`, …). Only labels change |

**Arpan's constant names already cover 24 of the 26 Stage 1/2 fields:** `COMPANION`, `PAIN_RELIEF`, `ORAL_FLUID`, `POSTURE`, `BASELINE_FHR`, `FHR_DECELERATION`, `AMNIOTIC_FLUID`, `FETAL_POSITION`, `CAPUT`, `MOULDING`, `PULSE`, `SYSTOLIC_BP`, `DIASTOLIC_BP`, `TEMPERATURE`, `URINE_PROTEIN`, `CONTRACTIONS_PER_10MIN`, `DURATION_OF_CONTRACTION`, `CERVIX_PLOT_X`, `DESCENT_PLOT_0`, `OXYTOCIN_UL_DROPS_MIN`, `MEDICINE`, `IV_FLUIDS`, `ASSESSMENT`, `PLAN`.

---

## 2. How Android does it today

**Checked directly:** `PartogramConstants.java` lines 1–240, the region checks, and the flavour folders.

- **Shape.** About 850 lines of Java setters: `new ParamInfo()` → `setParamName` → `setParamDateType("A")` → `setOptions(labels)` → `setValues(stored)` → `setConceptUUID(literal)` → `setFiveHourField(true)` → `add`. **It is pure data written as code.** The one session-dependent line (an oxytocin label) is commented out (`:352-353`).
- **Input types** are single letters: `A` dropdown, `C` text, `E`/`F`/`G`/`J` 1/2/3/4-digit integer, `H` decimal, `I` radio. `B`, `A1` and `D` are unused.
- **Which card shows a field** is set by five booleans (`onlyOneHour`, `halfHour`, `fifteenMin`, `fiveHour`, `eachEncounter`) plus a hard-coded list of "five hour" card names in `PartogramDataCaptureActivity.java:1158-1167`.
- **Validation ranges** are spread over three files: `ValidationConstants.kt` (used), `AppConstants.java` (FHR and contraction duration used; vitals unused and different) and comments in `ValidateStage3Fields.kt` that disagree with the code.
- **The same data is written in 5 places:** the builder, the `Params` enum (labels + uuids), the alert engine (matches by English label), the LCG print rows and the postpartum print.
- **No client or region differences in any clinical data.**
  - `AppRegion` is used near the partogram only for the video-call button, the Nepali calendar and the print layout.
  - The `elcgNepal` and `ezaziDefault` flavours override only icons, colours and strings.
  - So client-specific ranges are **new behaviour**, not a port.

**Stage 1/2 field set (26 fields, 6 sections):** listed field by field in appendix B §2.1, with stored values. Which card shows which field is in appendix A §3.3 and F.

---

## 3. JSON or TypeScript?

The data must be easy to read, review and change, must be the same for mobile and web, and must be checked automatically.

| Need | JSON files | TypeScript data (JSON-shaped, `as const satisfies`) |
|---|---|---|
| Readable, reviewable diff | ✔ | ✔ (looks the same as JSON) |
| Mobile (Metro) and web (Vite) can import it | ✔ | ✔ |
| A typo in a field id, option value, `conceptKey` or section is caught | ✗ only by a runtime check or a CI test; TypeScript widens imported JSON to plain `string` | ✔ **at compile time**, with autocomplete in both apps |
| Exact types for callers (`FieldId`, option values) | ✗ needs a code generator | ✔ free |
| Comments (Android source, why a value is odd) | ✗ JSON has none | ✔ |
| A runtime validator in the package | Required, but the package may not use zod (mobile zod 4 vs web zod 3) | Not needed |
| Server or remote updates later | ✔ native | ✔ export a JSON copy from the same data when needed |
| Editable by non-developers | Slightly easier | Same in practice; every change still goes through a PR and clinical review |

**✅ Decided (2026-10-14): TypeScript data modules.** A compile check showed the reason: in TypeScript data, a misspelled concept key, frequency or option value is a compile error; the same mistakes in a JSON file compile clean.
- They are written exactly like JSON: plain objects, no functions, no logic.
- Every value is checked by the compiler.
- Access is through small typed functions (`getField`, `getFieldsForCard`, `getValidationRange`), so callers never depend on the file format.
- If a JSON copy is ever needed (server, remote config, the old Angular partogram), a script can export it from the same data.

So the revamp gets the main benefit people expect from JSON (data separate from logic) without losing type safety. **If the team still prefers JSON**, the fallback is: JSON files + TypeScript types + a hand-written validator + a CI test that loads every file. It is workable, but it means more code for less safety.

---

## 4. Client-wise validation ranges: design

### 4.1 The conflict

ARCHITECTURE_RULES §7:
- line 142: "**MUST be identical across all clients** … clinical rules & concept UUIDs, … **validation logic** …"
- line 146: "**Clinical meaning goes in shared code, never a client config.**"

Different ranges per client was **not allowed** by that wording. ✅ **Resolved 2026-10-14:** the requirement was confirmed (same fields for every client, validation ranges may differ), and §7 now has the exception **§7a**, worded as in §4.2 below.

### 4.2 Proposed design (keeps the reason behind §7)

§7 exists so that clinical values never drift silently or hide in client branding config. The design keeps that:

1. **Validation logic stays identical** for every client: the same functions, the same cross-field rules (diastolic < systolic, diastolic needs systolic, "Yes needs details").
2. **Only the range numbers (min, max) may differ**, and only through a **named range profile** defined in `@ezazi/clinical-rules`. They are reviewed, tested and versioned together with the base values. They never go in `@ezazi/config` or in an app.
3. **The `default` profile = Android's values.** A client profile lists only the ranges it changes:

```ts
// ranges/base.ts — Android ValidationConstants.kt / AppConstants.java (code values, not comments)
export const BASE_RANGES = {
  baselineFhr:        { min: 90,   max: 220,   unit: 'bpm' },
  pulse:              { min: 30,   max: 250,   unit: 'bpm' },
  systolicBp:         { min: 30,   max: 300,   unit: 'mmHg' },
  diastolicBp:        { min: 20,   max: 180,   unit: 'mmHg' },
  temperature:        { min: 89.6, max: 109.0, unit: 'degF', decimals: 1 },
  contractionDuration:{ min: 0,    max: 100,   unit: 'sec' },
  oxytocinStrength:   { min: 1,    max: 10,    unit: 'iuPerL', decimals: 2 },
  infusionRate:       { min: 5,    max: 60,    unit: 'dropsPerMin' },
} as const satisfies RangeTable;

// ranges/profiles.ts — only what differs; empty = Android parity
export const RANGE_PROFILES = {
  default: {},
  nepal: {}, // e.g. { pulse: { min: 40, max: 200 } } once clinically approved
} as const satisfies Record<string, RangeOverrides>;

// API — identical logic for everyone; only the numbers come from the profile
getValidationRanges(profile: RangeProfileId): Readonly<RangeTable>;
validateField(fieldId, rawValue, { profile, values }): FieldIssue[];
```

4. **Guard rails, enforced by tests:**
   - An override may change only `min`/`max`, never the unit or the decimals.
   - `min < max`, and the range must fit the field's input limit (3 digits → at most 999).
   - Every profile id resolves.
   - **Alert thresholds (WHO Labour Care Guide) are not overridable.** They decide `obs.comment` and the risk score, so they stay the same for everyone.
5. **Choosing the profile.** The app maps its client to a profile id with one explicit line (mobile: `clientConfig.id` → `'default' | 'nepal'`). The package does not import `@ezazi/config`, so it stays loosely coupled. A mobile test checks that every registered client maps to an existing profile.
6. **Error messages** carry the range numbers as parameters, so "must be between 40 and 200" always shows the profile's values.

### 4.3 What needs sign-off

| # | Decision | Proposed |
|---|---|---|
| R1 | Amend ARCHITECTURE_RULES §7 to allow per-client **range values** in `@ezazi/clinical-rules` profiles | Yes, worded as in §4.2 |
| R2 | Which ranges may vary | Hard validation ranges only, not alert thresholds |
| R3 | Who approves a profile change | A clinical reviewer, named per client |
| R4 | Initial values | All profiles = Android code values, until a client asks for a change |

---

## 5. Proposed data model (Stage 1/2 first)

```
packages/clinical-rules/src/
├── fields/
│   ├── types.ts          FieldDefinition, InputSpec, OptionDefinition, SectionId, FieldFrequency
│   ├── sections.ts       6 Stage 1/2 sections in display order (+ Stage 4 later)
│   ├── stage1And2Fields.ts  the 26 Stage 1/2 fields: pure data
│   ├── fieldsForCard.ts  getFieldsForCard(cardName, { isSos }) — replaces the 5 flags
│   └── __tests__/        matrix test against Android (appendix A §3.3)
├── ranges/
│   ├── base.ts           Android ranges (one table)
│   ├── profiles.ts       per-client overrides
│   └── __tests__/        guard rails (§4.2)
└── validation/           validateField / validateCard: cross-field rules, i18n keys
```

**One field, as data:**

```ts
{
  id: 'baselineFhr',
  section: 'baby',
  conceptKey: 'BASELINE_FHR',          // Arpan's constant name; no uuid
  labelKey: 'partogram.field.baselineFhr',
  input: { kind: 'integer', maxDigits: 3 },
  rangeId: 'baselineFhr',               // looked up in the active range profile
  frequency: { stage1: 'everyCard', stage2: 'everyCard' },
},
{
  id: 'cervix',
  section: 'labourProgress',
  conceptKey: 'CERVIX_PLOT_X',
  labelKey: 'partogram.field.cervix',
  input: {
    kind: 'select',
    options: {
      stage1: [{ value: '10' }, { value: '9' }, /* … */ { value: '5' }],
      stage2: [{ value: 'P', labelKey: 'partogram.option.cervix.pushing' }, { value: '10' }],
    },
  },
  frequency: { stage1: 'vaginalExam', stage2: 'everyCard' },
}
```

**Android's five flags become one frequency value per stage:**

| Android flags | `frequency` | Shown on |
|---|---|---|
| `onlyOneHour` | `'hourly'` | `_1` cards |
| `halfHour` + `fifteenMin`, or `eachEncounter` | `'everyCard'` | every card |
| `fiveHour` (really every 4 h) | `'vaginalExam'` | `Stage1_Hour1/5/9/13_1`, `Stage2_Hour2_2` (one named list in `cards/`) |
| SOS cards | — | every field of the stage |

**Labels.** The package holds i18n **keys** only. The English text comes from the Android literals and lives in each app's locale files (mobile `en.json`). Decision L1 in §7: the package could also ship a shared English file, so mobile and web cannot drift.

---

## 6. Phases (each one commit, each green)

| Phase | Content | Depends on |
|---|---|---|
| **0** | Decisions in §7. F1 ✅ TypeScript · R1 ✅ §7a written | Team |
| **1** | ✅ **Done 2026-10-15.** Stage 1/2 fields (26, 6 sections, Android stored values), `getCardLayout` / `getSosLayout` (tested card by card against a port of Android's filters), saving formats (`encodeInfusion`, `encodeMedicine`, "No") | F1 ✅ |
| **2** | ✅ **Done 2026-10-15.** Ranges: `BASE_RANGES` (Android values), `RANGE_PROFILES` (`default` + `nepal`, both empty), `getValidationRanges`, guard-rail tests | R1 ✅ |
| **3** | Validation: `validateField`/`validateCard` for Stage 1/2 (ranges, diastolic < systolic, diastolic needs systolic, oxytocin/IV/medicine "Yes needs details"), number cleanup (native digits, `,` → `.`), results as i18n keys + numbers | 2 |
| **4** | Mobile wiring check: a test that every `conceptKey` exists in Arpan's `obs.ts`; the 2 missing concepts added with him | Arpan |
| **5** | Stage 4 fields and ranges (with Stage 4 cards) | Stage 4 cards |
| **6** | Delivery form fields | — |
| **7** | Alert codes (`G`/`R`/`''`) and the risk score | A1 answered |

---

## 6a. Fit with the new UI designs (Timeline + Data capture, received 2026-10-15)

The rules must feed these two screens without UI-specific code in the package. Package = what and when (plain data, epoch ms, keys); app = how it looks (colours, local time, BS/AD, translations).

### Data capture screen ("Scheduled observation · Stage 1 · Observation 9:30 AM", section tabs, chip buttons, Next)

| Design element | Package support | Status |
|---|---|---|
| Section tabs (Supportive care … Shared Decision) | `getCardLayout(cardName).sections`. **Tabs must come from this list**: a half-hour card has no Supportive care or Woman tab, a 15-minute card has no Supportive care tab, an exam card has all 6 | ✅ ready |
| "Next" moves tab by tab | `sections` is in Android order | ✅ ready |
| Chip buttons (Yes / No / Woman Declines, Supine / Mobile) | `input.kind: 'select'` + `getFieldOptions(field, stage)`; the chip saves `option.value` (`Y`/`N`/`D`, `SP`/`MO`) | ✅ ready |
| Number fields (FHR, pulse…) | `input.kind: 'integer' / 'decimal'` with Android's limits | ✅ ready |
| Medication tab | `input.kind: 'infusion' / 'medicineList' / 'noteList'` + saving helpers | ✅ ready (sub-form option lists later) |
| "Scheduled observation" vs SOS | `getCardLayout` (scheduled) vs `getSosLayout(stage)` (SOS shows every field) | ✅ ready |
| "Observation 9:30 AM" | Card `encounter_time` → `parseUtcTimestamp` → epoch ms; the app formats local time / BS date | ✅ ready |
| Errors per tab before "Next" | Phase 3 must validate **a subset of fields** (one section) as well as the whole card, and return errors keyed by field id | ☐ Phase 3 requirement |
| Labels ("COMPANION?") | `labelKey`; the design text is presentation | ✅ — see label notes below |

### Timeline screen (stage stepper, Completed / Missed / Due now / Upcoming, SOS, End First Stage)

| Design element | Package support | Status |
|---|---|---|
| Stage stepper 1. Stage 1 · 2. Stage 2 · 3. Delivery · 4. Early Postpartum | Needs a rule: card names → current UI stage (Android `findCurrentStage`), returning mobile's existing `'stage1' \| 'stage2' \| 'delivery' \| 'earlyPostpartum'` | ☐ add with Stage 4 |
| **Completed** / **Missed** / **Due now** | Needs a pure card-status rule (Android `TimelineAdapter`): newest card and no Decision Pending → due now; card with obs → completed; older card with no obs → missed. Return mobile's existing `CheckpointStatus` values | ☐ next, with the card engine |
| **Upcoming** ("available at 11:00 AM, in 30 min", locked) | `getUpcomingStep(latestCard)` → next card + `dueAt`. Android has no row for a future card; the UI row is display-only, no DB row | ✅ ready |
| "Recorded at 9:32 AM" | From the card's obs `created_date` (app data) | app |
| SOS button | SOS rules (`canRaiseSos`, label) | ☐ SOS phase |
| End First Stage | `getStageStart('stage2', now)` | ✅ ready (visit-closing outcomes later) |

### Label notes for the designer (stored values are not affected)

- "Women Declines" in the design; Android shows "Woman Declines". The stored value is `D` either way.
- "ORAL RELIEF?" in the design; the field is **Oral Fluid** (concept `ORAL_FLUID`). Looks like a typo in the design.
- The design shows all 6 tabs. That is right for an exam card (e.g. the first card, `Stage1_Hour1_1`), but a half-hour card (`_2`) has only Baby, Labour Progress, Medication and Shared Decision, and a 15-minute Stage 2 card has no Supportive care or Woman tab. The tabs must follow `getCardLayout`, not a fixed list of 6.

## 7. Decisions needed before Phase 1

| # | Question | Proposed | Who |
|---|---|---|---|
| F1 | TypeScript data or JSON? | ✅ **Decided 2026-10-14: TypeScript data** (§3). Plain-object data files, `as const satisfies`, no logic inside; JSON exported later only if a server needs it | You |
| R1 | Amend ARCHITECTURE_RULES §7 for per-client **range values** | ✅ **Decided 2026-10-14** (confirmed requirement: same fields for every client, ranges may differ). Written as ARCHITECTURE_RULES §7a + §9, root `ARCHITECTURE.md`, and eslint rules | Done |
| R2 | Are alert thresholds per client too? | No | Clinical |
| R3 | Who approves a client's ranges? | A named clinical reviewer | Product |
| R4 | Starting values | Android code values for every client | Clinical |
| V1 | Which Android range set is right (code vs comments, appendix C §4.1) | Code values | Clinical |
| V2 | "Diastolic needs systolic" in Stages 1/2 too (Android: Stage 4 only) | Yes | Clinical |
| L1 | Labels: keys only, or also a shared English file in the package | Keys + shared English file | You |
| C1 | Who adds the 2 missing Stage 1/2 concepts to Arpan's `obs.ts` | Arpan | Arpan |
| S1 | Is `Stage2_Hour2_2` right as the only Stage 2 vitals card (Android parity) | Keep for now | Clinical |
