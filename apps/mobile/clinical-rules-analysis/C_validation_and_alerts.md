# C. Clinical field validation and alert/threshold rules (legacy eZAZI Android)

> In this file "Stage 3" means Android `STAGE_3` = the **UI Stage 4** (postpartum cards), except §1.3, which is the UI Stage 3 delivery form. Two rows in §2.1 were corrected after a direct source check (amniotic fluid alert, second-stage duration).

Source: `Intelehealth/elcg-fhw-mobileapp` @ `ezazi_sprint_47_whitelabel_master` (head 8185b00). Read only.

Path abbreviations used in the citations below:
- `J/` = `app/src/main/java/org/intelehealth/ezazi/`
- `R/` = `app/src/main/res/`

Legend for "Enforced":
- **IF** = Android `InputFilter`, `inputType` or `maxLength`. Blocks keystrokes as you type.
- **SAVE** = hard validator. Blocks the save and shows a dialog or field error.
- **TOAST** = informational toast only. Does not block anything.
- **INLINE** = text watcher that clears or rejects the value as you type.
- **SOFT** = confirm dialog. The user can override it.
- **ALERT** = output colour stored in `obs.comment` (`G`/`R`, legacy `Y`). Never blocks.

---

## 0. How the pieces fit (Android)

1. **Field catalogue.** `J/partogram/PartogramConstants.java` defines every partogram parameter.
   - Display label, concept UUID, data type code and options/values.
   - Stage 1/2 list: `:120-481`. Stage 3 list: `:483-852`.
   - Data type codes (`:14-35`): `A` single dropdown, `B` multi dropdown, `C` text, `E` 1-digit int, `F` 2-digit int, `G` 3-digit int, `H` decimal "4 digit", `I` radio, `J` 4-digit int.
2. **Input filters.** These are derived from the data type code in `J/partogram/adapter/PartogramQueryListingAdapter.java:307-347`.
3. **Range "toasts" while typing.** `PartogramQueryListingAdapter.java:352-431` and `:1283-1321`, `:1518-1567`. They are informational only (see §4).
4. **Save-time validation.** `J/partogram/PartogramDataCaptureActivity.java` `saveObs()`.
   - Stage 3: `ValidateStage3Fields.validatePostpartumMonitoringFromParams` runs first (`:422-437`).
   - All stages then use `ValidatePartogramFields` and the medication validators in an `if/else` chain (`:711-733`). Only the **first** failure is shown.
5. **Alert colour.** This is computed per obs at build time (`PartogramDataCaptureActivity.java:897-904`) and stored in `obs.comment`.
   - Stage 1/2 use `PartogramAlertEngine.getAlertNameUpdated()`.
   - Stage 3 uses `getStage3AlertName()`.
6. **Visit risk score.** `VisitAlertProcessor` / `VisitRiskProcessorInBatch` sum the alert colours of the **latest obs per concept** for the current stage.
   - The cervix "time at same dilatation" score is added on top.
   - The result is written to visit attribute `VISIT_RISK` (`0e798578-96c1-450b-9927-52e45485b151`, `J/utilities/UuidDictionary.java:148`).
   - It is read back by the active-visit list query (`J/builder/PatientQueryBuilder.java:105-106, 274-275`).
7. **Admission.** `J/activities/admission/validation/AdmissionValidator.kt` (pure, ported from the legacy `PatientOtherInfoFragment.areValidFields()`), plus a parity soft-warning in `J/activities/admission/AdmissionDataActivity.kt:155-169`.
8. **Delivery outcome (Stage 3 entry).** `J/stage3/activities/WomenDeliveryDetailsActivity.kt` `validateFields()` (`:119-331`).

---

## 1. Field validation rules

### 1.1 Stage 1 and Stage 2 partogram fields

All fields are optional. The "at least one value" check is commented out (`PartogramDataCaptureActivity.java:703-704`). A range is checked only when the value is non-empty.

| Field (label in code) | Concept UUID | Stage | Type / IF | Hard range (SAVE) | Error string id (args) | Notes / citations |
|---|---|---|---|---|---|---|
| Companion | `5090AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | 1,2 | dropdown Y/N/D | - | - | `PartogramConstants.java:126-134`; hourly field |
| Pain relief | `9d313f72-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown Y/N/D | - | - | `:136-144` |
| Oral fluid | `9d31451b-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown Y/N/D | - | - | `:146-154` |
| Posture | `9d3148b1-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown SP/MO | - | - | `:156-164` |
| Baseline FHR | `9d315400-538f-11e6-9cfe-86f436325720` | 1,2 | int, IF `LengthFilter(3)` + `TYPE_CLASS_NUMBER` (`Adapter:344-346`) | **90-220** inclusive (`ValidatePartogramFields.java:41-42`, `AppConstants.java:58-59`) | `baseline_fhr_err` (%1$s=90, %2$s=220) `strings.xml:1090` | SAVE `DataCapture:484-485, 717-718`; TOAST `Adapter:1283-1289` |
| FHR deceleration | `9d31573c-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown N/E/L/V | - | - | `PartogramConstants.java:180-189` |
| Amniotic fluid | `9d3160a6-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown I/C/M+/M++/M+++/B | - | - | `:191-200` |
| Fetal position | `9d316387-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown A/P/T | - | - | `:202-210` |
| Caput | `9d316761-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown 0/+/++/+++ | - | - | `:212-220` |
| Moulding | `9d316823-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown 0/+/++/+++ | - | - | `:222-231` |
| Pulse (woman) | `5087AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | 1,2 | int, IF `LengthFilter(3)` | **30-250** (`ValidatePartogramFields.java:44-45` → `ValidationConstants.kt:26-27`) | `pulse_err` (%1$d,%2$d) `strings.xml:1091` | SAVE `DataCapture:487-488, 719-720` (skipped for stage 3 here); TOAST `Adapter:1291-1297` |
| Systolic BP | `5085AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | 1,2 | int, IF `LengthFilter(3)` | **30-300** (`ValidatePartogramFields.java:15-22` → `ValidationConstants.kt:29-30`) | `systolic_bp_range_toast_err` `strings.xml:1092` | SAVE `DataCapture:490-491, 721-724`. `Integer.parseInt` with no try/catch |
| Diastolic BP | `5086AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | 1,2 | int, IF `LengthFilter(3)` | **20-180 and DBP < SBP**. Skipped when **either** SBP or DBP is empty (`ValidatePartogramFields.java:24-32`) | `diastolic_bp_range_toast_err` (`strings.xml:1093`; combines range and "< SBP" text) | SAVE `DataCapture:493-494, 725-728`. INLINE `Adapter:880-901`: if SBP is empty, clear DBP and toast "Enter Systolic BP before Diastolic BP"; if SBP ≤ DBP, clear DBP and toast "Diastolic BP must be less than Systolic BP" (hard-coded English). INLINE `Adapter:857-878`: typing SBP clears DBP when SBP < DBP |
| Temperature (°F) | `5088AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | 1,2 | decimal, IF `TYPE_CLASS_NUMBER|FLAG_DECIMAL`, `LengthFilter(5)`, `DecimalDigitsInputFilter(3,1)` (`Adapter:324-333`) | **89.6-109.0 °F** (`ValidatePartogramFields.java:47-48` → `ValidationConstants.kt:35-36`) | `temp_error_new` (%1$.1f,%2$.1f) `strings.xml:1096` | SAVE `DataCapture:496-497, 729-730`. Label says °F; a comment at `PartogramConstants.java:264` still says "centigrade" |
| Urine protein | `9d3168a7-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown Negative/Trace/P1+…P4+ | - | - | `:270-279` |
| Urine acetone | `968f9bc2-b33d-4daf-b59f-79d9a899e018` | 1,2 | dropdown Negative/Trace/A1+…A4+ | - | - | `:281-289` |
| Contractions per 10 min | `9d316929-538f-11e6-9cfe-86f436325720` | 1,2 | int, IF `LengthFilter(1)` (type E, `Adapter:335-337`) → 0-9 | **none** | - | `PartogramConstants.java:296-303`. Only the input filter limits it |
| Duration of contractions (s) | `9d3169af-538f-11e6-9cfe-86f436325720` | 1,2 | int, IF `LengthFilter(3)` | **0-100** (`ValidatePartogramFields.java:50-51`, `AppConstants.java:55-56`) | `contraction_duration_err` (%1$s,%2$s) `strings.xml:1095` | SAVE `DataCapture:499-500, 731-732`; TOAST `Adapter:1299-1305` |
| Cervix plot [X] (cm) | `9d316ab5-538f-11e6-9cfe-86f436325720` | 1: 10…5; 2: "Pushing"(P)/10 | dropdown | - | - | `PartogramConstants.java:314-329`. **No monotonic (non-decreasing) check anywhere** |
| Descent plot [O] (fifths) | `9d316d41-538f-11e6-9cfe-86f436325720` | 1,2 | dropdown 5…0 | - | - | `:331-344`. **No ordering check** |
| Oxytocin (U/L, drops/min) | `9d316d82-538f-11e6-9cfe-86f436325720` | 1,2 | radio Yes/No + sub-form | If Yes: strength required, **1-10** (INLINE clears out-of-range values, `Adapter:1250-1257`); rate required, **5-60** drops/min (INLINE `Adapter:980-1021`, SAVE `Medication.java:108-120`); infusion status required | `error_oxytocin` `strings_ezazi.xml:54` | Strength IF `LengthFilter(5)`+`DecimalDigitsInputFilter(2,2)` (`Adapter:1216-1220`; the comment says "1 after"). Rate IF `LengthFilter(2)` (`Adapter:981`). SAVE `ParamInfo.java:248-266`, `DataCapture:711-712` |
| IV fluids | `98c5881f-b214-4597-83d4-509666e9a7c9` | 1,2 | radio + type dropdown (RL/NS/D5/Other) | If Yes: type required ("Other" text ≤20 chars, `Adapter:756-757`); rate **5-60**; status required | `error_iv_fluid` `strings_ezazi.xml:53` | SAVE `Medication.java:104-106,112-120`, `DataCapture:713-714` |
| Medicine | `c38c0c50-2fd2-4ae3-b7ba-7dd25adca4ca` | 1,2 | radio + list | If Yes: ≥1 medicine; each needs name, strength, dosage, dosageUnit, form, route | `error_medicine` `strings.xml:1088` | `ParamInfo.java:268-280`, `Medicine.java:191-198`, `DataCapture:715-716` |
| Assessment / Plan | `67a050c1-35e5-451c-a4ab-fff9d57b0db1` / `162169AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | 1,2 | radio/text | - | - | `PartogramConstants.java:407-424` |
| Supervisor doctor | `7a9cb7bc-9ab9-4ff0-ae82-7a1bd2cca93e` | 1,2 | text, IF `FirstLetterUpperCaseInputFilter` | - | - | `Adapter:310-312` |

### 1.2 Stage 3 (early postpartum) monitoring fields

Cards are every 15 min in hour 1, every 30 min in hour 2, and hourly in hours 3-4 (`J/partogram/utils/Stage3EncounterHelper.kt:19-24`).

All fields are optional. The validator is `J/partogram/utils/ValidateStage3Fields.kt`. It returns the **first** failure, and its result blocks the save (`DataCapture:422-437`).

| Field | Concept UUID | Type / IF | Hard range (SAVE) | Error id (args) | Cross-field / notes |
|---|---|---|---|---|---|
| Pulse (woman) | `5087AAAA…` (same concept as stage 1/2) | int, `LengthFilter(3)` | **30-250** (`ValidateStage3Fields.kt:190-197`) | `err_pulse_range` `strings_ezazi.xml:213` | Comment says "40-200" (`:189`); the code uses 30-250 |
| Systolic BP | `5085AAAA…` | int, `LengthFilter(3)` | **30-300** (`:201-207`) | `err_systolic_range` `:214` | Comment says 70-200 |
| Diastolic BP | `5086AAAA…` | int, `LengthFilter(3)` | **20-180** (`:220-222`), **SBP required first** (`:213-215`), **DBP < SBP** (`:224-230`) | `err_enter_systolic_first` `:217`, `err_diastolic_range` `:215`, `err_diastolic_less_than_sys` `:216`, `err_invalid_number` `:225` | Comment says 40-120 |
| Temperature (°F) | `5088AAAA…` | decimal, `LengthFilter(5)`+`DecimalDigits(3,1)` | **89.6-109.0** (`:234-245`) | `err_temperature_range` (%.1f) `:218` | Parse errors are caught and reported as out of range |
| Respiratory rate (mother) | `5242AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | int, `LengthFilter(3)` | **10-80** (`:248-252`) | `err_rr_range` `:219` | Comment says 10-60 |
| Blood loss (ml) | `585c2f4a-16d3-4fd7-8b50-2927e14ca379` | int, `LengthFilter(4)` (type J, `Adapter:341-343`) | **0-3000** (`:255-259`) | `err_blood_loss_range` `:220` | Comment says 0-5000 |
| Uterus contracted / Urine passed in 2 h / Hematoma | `13de11c4-…` / `cb6ee6f9-…` / `afd25b45-…` | radio Y/N | - | - | Saved normalised to `Y`/`N` (`DataCapture:647-653`) |
| Ongoing complications (mother) | `caa174fc-5889-443e-b53d-701fb2e85c23` | radio + multi-select JSON `{"any ongoing complication","complications","other value"}` | If "yes", ≥1 complication required. If "Other" is selected, its text is required. Invalid JSON is an error. (`:354-384`) | `select_mother_complication_error` `strings_ezazi.xml:255`, `specify_other_mother_complication_error` `:271` | Options: `J/partogram/utils/MultiSelectDropdownHandlerForDataCapture.kt:27-34` |
| Assessment / Plan (mother) | `67a050c1-…` (**same UUID as stage 1/2 Assessment**) / `5991aeaf-…` | text | - | - | `PartogramConstants.java:95-96` |
| Newborn RR | `e642e4a6-2799-488f-9f95-eec27a3bb756` | int, `LengthFilter(3)` | **10-98** (`:291-295`) — **only if live birth** | `err_nb_rr_range` `:222` | Comment says 30-90. The live-birth gate is `DataCapture:1226-1264` (BIRTH_TYPE obs == "LIVE BIRTH") |
| Newborn SpO2 (%) | `ef9490bc-b039-45bc-98a8-34d55b750e04` | int, `LengthFilter(3)` | **30-100** (`:298-302`) | `err_nb_spo2_range` `:223` | Comment says 50-100 |
| Newborn temperature (°F) | `5c74ba33-b194-4a1a-b6e8-cfca07d2a593` | decimal | **89.6-109.0** (`:305-309`) | `err_nb_temp_range` `:224` | Comment says 95.0-107.6 |
| Grunting / Chest indrawing / Fast breathing / Feet warm / Cyanosed skin / UC oozing | `694d18a3…` / `5d9c44df…` / `9d2ebbfd…` / `d16058b1…` / `641cf6ac…` / `995ab5c8…` | radio Y/N | - | - | `PartogramConstants.java:668-786` |
| Suckling & feeding | `1a49a4ef-ad20-4cd8-b176-06eb6fbf9971` | dropdown "Not yet breastfed"/Y/N | - | - | `:788-800` |
| Ongoing complications (newborn) | `820ae093-d3ab-402a-9a81-279963cf9dc8` | same JSON rule as mother | as for mother | `select_newborn_complication_error`, `specify_other_newborn_complication_error` | `ValidateStage3Fields.kt:280-284` |

`ValidationConstants.NEWBORN_PULSE_MIN/MAX` (`ValidationConstants.kt:9-10`) is defined but has no field.

### 1.3 Delivery outcome form (start of Stage 3)

Source: `J/stage3/activities/WomenDeliveryDetailsActivity.kt` `validateFields()`. It is short-circuit: one error at a time, with `TextInputLayout.error`. Concept UUIDs are in `J/stage3/Utils/DeliveryDetailsConcept.kt:3-24`.

| Field | Concept | Rule | Enforced / message |
|---|---|---|---|
| Date of delivery | `79a1d8d7-b224-40f4-8d99-80e2936c96e3` | Required (`:128-134`) | SAVE `this_field_is_mandatory` |
| Time of delivery | `8b30dda2-ac0a-4031-a7d1-1b72c6dae5fe` | Required (`:137-143`) | SAVE |
| Delivery date+time | - | Must be **strictly before now**, truncated to the minute (`:162-173`) | SAVE `date_of_delivery_future_not_allowed` `strings_ezazi.xml:257` |
| Delivery date+time vs active labour | patient attr `ACTIVE_LABOR_DIAGNOSED` | Must be **strictly after** the active-labour-diagnosed datetime (`:176-194`) | SAVE `date_of_delivery_cannot_be_before_the_active_labor_date` `:258` |
| Mode of delivery | `57ca9fc6-…` | Required. If "Other", text is required (`:200-216`) | SAVE |
| Perineal tear | `123620AAAA…` | Yes/No required. If Yes, degree (`239be4e8-…`) is required (`:488-517`) | SAVE |
| Placenta & membranes status | `1199f2fc-…` | Required (`:219-225`) | SAVE |
| Time of placenta delivery | `1bb64c6f-…` | Required. Must be **strictly after** the time of delivery, comparing `HH:mm` only (`:227-245`, `:574-585`) | SAVE `error_placenta_time_after_delivery` `:239` |
| Placental/cord abnormality | `59e08937-…` | Optional. If Yes, text is required (`:519-539`) | SAVE |
| AMTSL medications | `cc089bec-…` | Required. If it contains "Other", text is required (`:249-259`) | SAVE |
| Type of birth | `24b353cf-…` | Required (`:261-264`). Stillbirth sub-type ("Fresh"/"Macerated") is **not** required | SAVE |
| Baby sex | `7f6ceddb-…` | Required (`:266-269`) | SAVE |
| Apgar 1 min / 5 min | `8f218b75-…` / `f3925225-…` | Live birth only: required, **0-10** (`:272-292`). Dropdown 0..10 (`R/values/arrays_ezazi.xml:290-302`, `DeliveryDetailsUIController.kt:657-683`) | SAVE `error_invalid_apgar_range` `strings_ezazi.xml:200` |
| Resuscitation, skin-to-skin, breastfed within 1 h, gestation (Full-term/Pre-term/IUGR/Post-term) | `82c4eb32…`, `622e37c3…`, `ed1c72d2…`, `9d2d7b41…` | Live birth only: required (`:294-326`) | SAVE |
| Birth weight (g) | `debdcf33-e565-466a-aca1-6d98a8441553` | Live birth only: **required, no range check** (`:298-304`). IF `inputType=number`, `maxLength=5` (`R/layout/activity_women_delivery_details.xml:655-656`) | SAVE (required only) |
| Congenital anomaly | `9d2d84c2-…` | Yes/No required. If Yes, ≥1 option. If "Other", text (`:541-571`) | SAVE |

### 1.4 Registration (personal info)

- **Age ≥ 13 years.**
  - SAVE: `J/activities/addNewPatient/PatientPersonalInfoFragment.java:856-858`.
  - DOB picker max date = today − 13 y: `:266, :366-373`, BS picker bounds `:413`.
  - Message `patient_age_validation` = "Age must be greater than 13 years" (`R/values/strings.xml:1105`). The message says ">", but the rule is ≥.
- **Upper age.** Only `maxLength=2`, i.e. ≤ 99 (`R/layout/fragment_patient_personal_info.xml:306-308`).
- Mobile number must be 10 digits (`:1119-1121`). This is not clinical.

---

## 2. Alert thresholds (soft)

### 2.1 Per-observation alert colour

The colour is stored in `obs.comment`.
- Stage 1/2: `PartogramAlertEngine.getAlertNameUpdated()` (`J/partogram/PartogramAlertEngine.java:199-390`).
- Stage 3: `getStage3AlertName()` (`:406-532`).
- Matching is by **section name and display label strings**, not concept UUID.
- The default for any non-empty captured value is `"G"`. Empty values give `""`.

**Stage 1/2 (ticket EZ-753 "updated" engine)** compared with the WHO Labour Care Guide alert column:

| Section / field | Android → `R` when | Line | WHO LCG alert | Match? |
|---|---|---|---|---|
| Companion | `N` (Y, D → G) | `:206-212` | N | ✔ |
| Pain relief | `N` | `:213-219` | N | ✔ |
| Oral fluid | `N` | `:220-226` | N | ✔ |
| Posture | `SP` | `:227-232` | SP | ✔ |
| Baseline FHR | `<110` or `≥160` | `:236-244` | <110, ≥160 | ✔ |
| FHR deceleration | `L` (N/E/V → G) | `:245-252` | L | ✔ |
| Amniotic fluid | intended `M+++`, `B`, **but never fires**: the engine matches the label "Amniotic fluid meconium" while the field is named "Amniotic Fluid" (`PartogramConstants.java:62`) | `:253-262` | M+++, B | ✘ (bug; verified) |
| Fetal position | `P`, `T` | `:263-269` | P, T | ✔ |
| Caput | `+++` | `:273-280` | +++ | ✔. Android stores none as `"0"` while the engine tests `"N"`; `"0"` still falls through to G |
| Moulding | `+++` | `:281-288` | +++ | ✔ |
| Pulse | `<60` or `≥120` | `:291-299` | <60, ≥120 | ✔ |
| Systolic BP | `<80` or `≥140` | `:300-306` | <80, ≥140 | ✔ |
| Diastolic BP | `≥90` | `:307-313` | ≥90 | ✔ |
| Temperature (°F) | `<95` or `≥99.5` | `:314-316` | <35.0 °C, ≥37.5 °C (= 95.0 / 99.5 °F) | ✔ (in °F) |
| Urine protein | `P2+`, `P3+`, `P4+` | `:324-330` | P++ | ✔ |
| Urine acetone | `A2+`, `A3+`, `A4+` | `:341-347` | A++ | ✔ |
| Contractions / 10 min | `≤2` or `>5` | `:358-364` | ≤2, >5 | ✔ |
| Duration of contractions | `<20` or `>60` s | `:372-381` | <20, >60 | ✔ |
| Cervix | not in the engine; handled separately as a time-based score (§2.3) | - | 5 cm ≥6 h, 6 ≥5 h, 7 ≥3 h, 8 ≥2.5 h, 9 ≥2 h | ✔ thresholds (`CervixPlotConfig.kt:4-10`) |
| Descent | none | - | none | ✔ |
| **Second stage duration** | **not in the alert engine or risk score**. It exists only as a warning dialog shown when the Timeline opens (`TimelineVisitSummaryActivity.calculateStageDurationsAndShowDialog`, `:1193-1272`): Stage 1 ≥12 h (parity 0) / ≥10 h, Stage 2 ≥3 h / ≥2 h, duration = first→last card time | - | ≥3 h nulliparous, ≥2 h multiparous | ◐ partial (dialog only, no colour/score). Cards also hard-cap at Hour5 card 4 / Hour15 card 2 |
| Medication / shared decision making | none | `:382-388` | none | ✔ |

`getAlertName()` (`:11-195`) is **dead code**: it has no callers. It is the pre-EZ-753 engine, which still uses yellow for Companion N, Pain N, Posture SP, Decel V, M+/M++, Caput ++, Moulding ++, and tests the label "Temperature(C)" against <35 / ≥37.5. Nothing produces `"Y"` any more.

**Stage 3 (postpartum).** These are app-specific thresholds; they are not in the WHO LCG.

| Section / field | `R` when | Line |
|---|---|---|
| Woman pulse | `<60` or `≥120` | `:417-421` |
| Woman SBP | `<80` or `≥140` | `:423-427` |
| Woman DBP | `≥90` | `:429-433` |
| Woman temp °F | `<95` or `≥99.5` | `:435-438` |
| Woman RR | `>30` | `:440-444` |
| Blood loss | `≥500` ml | `:446-450` |
| Uterus contracted | `N`/`NO` | `:452-455` |
| Urine passed in 2 h | `N`/`NO` | `:457-460` |
| Hematoma | `Y`/`YES` | `:462-465` |
| Ongoing complications (mother) | JSON `"any ongoing complication" == yes` | `:467-470`, `:394-405` |
| Newborn grunting / chest indrawing / fast breathing / cyanosed / UC oozing | `Y`/`YES` | `:477-484` |
| Newborn RR | `>60` | `:486-490` |
| Newborn SpO2 | `<92` | `:492-496` |
| Feet warm | `N`/`NO` | `:498-501` |
| Newborn temp °F | `<97.7` or `>99.5` | `:503-507` |
| Suckling & feeding | `N` ("Not yet breastfed" → G) | `:509-512` |
| Ongoing complications (newborn) | yes | `:514-517` |

A parse failure yields `""` rather than `"G"` (`:521-524`). An unknown label also yields `""` (`:526-529`).

### 2.2 Visit risk score (`VISIT_RISK`)

- **Per-obs score.** `AlertScoreCalculator.calculateUpdated`: `R` = 1.0, everything else 0 (`J/activities/homeActivity/riskscores/AlertScoreCalculator.kt:26-36`).
- **Which obs.** The latest obs per concept in `RiskConcepts.ALL_RISK_CONCEPTS` (`J/activities/homeActivity/RiskConcepts.kt:7-66`).
  - The query is stage-aware: if the latest card is `Stage3_*`, only Stage3 (and Stage3 SOS) obs are counted; otherwise only Stage1/2 obs (`J/database/dao/ObsDAO.java:1374-1429`).
  - Obs with an empty comment are skipped (`:1448`).
- **BP pair.** SBP and DBP together contribute at most 1.0 (`VisitAlertProcessor.kt:32-51`, `VisitRiskProcessorInBatch.kt:36-54`).
- **Cervix.** Only added when stage 3 has not started (`VisitAlertProcessor.kt:53-60`).
  - Find how long the current dilatation value has been unchanged. This walks back over consecutive equal values in `encounter_time` order (`CervixHistoryResolver.kt:9-44`, `ObsDAO.java:1242-1290`).
  - If `now − start ≥ threshold[value]`, add **2.0** (`CervixPlotEvaluator.kt:6-38`, `CervixPlotConfig.kt:4-12`).
  - Values 10 and "P" have no threshold and score 0.
  - This is a live timer: it fires even without a new measurement.
- **Persistence.**
  - On save: `PartogramDataCaptureActivity.java:763-774`.
  - Batch recompute for all visits: `VisitAlertBridgeForRiskCalculations.kt:17-28`, triggered from `HomeActivity.java:828`.
  - Delivery outcome resets it to `"0"` (`J/stage3/db/DeliveryDetailsRepository.kt`, `upsertVisitAttribute(...VISIT_RISK,"0")`).
- **Consumption.**
  - **Active-patient card.** `score > 0` gives the red "high alert" badge with the numeric score; `== 0` gives green (`J/activities/activePatientsActivity/ActivePatientAdapter.java:140-188`). The old >3.5 / ≥0.5 three-colour logic is commented out at `:146-170`.
  - **Sort order.** `visibilityOrder` = 3 if `>3.5`, 2 if `≥0.5`, else 1, and 4 if the current card has no obs (blinking) (`J/ui/visit/VisitQueryResultBinder.java:65-83`).
  - **LCG alerts list (prescription / doctor view).** Latest obs with comment `R`, rendered with the `RiskConcepts.alertThresholdFor()` label (`J/ui/prescription/data/PrescriptionRepository.kt:303-336`, `RiskConcepts.kt:86-147`).
  - **eLCG encounter list badge.** `ObsDAO.countEncounterAlert` = Σ(R → 2, Y → 1) over **all** obs of the encounter (`ObsDAO.java:997-1014`). Red if `>22`, yellow if `≥15` (`J/ui/elcg/adapter/viewholder/ELCGEncounterHolder.kt:30-36`). This is legacy weighting.
  - **Notifications.** No alert-driven notification was found. Notifications come from card generation only (`CardGenerationEngine`).

### 2.3 Dead or legacy scoring still in the tree

- `AlertScoreCalculator.calculate()` plus `RiskWeightConfig.redWeights` (`RiskWeightConfig.kt:5-72`) have no callers.
  - Weights: Y = 0.5; M+++/B = 2.0; P3+/A3+ = 1.5; P4+/A4+ = 2.0.
  - It includes a **°C temperature rule (<35, ≥37.5) applied to °F data** (`AlertScoreCalculator.kt:79-80`).
- `HomeActivity.loadVisitsOld()` (`HomeActivity.java:1030-1200`) uses R = 2, Y = 1, G = 0; red if >22, yellow if ≥15.

---

## 3. Admission clinical rules

Source: `J/activities/admission/validation/AdmissionValidator.kt`.
- The validator **accumulates** all failures, unlike the partogram validators.
- Gravida is checked only after everything else passes.

| Field | Rule | Line | Message id |
|---|---|---|---|
| Admission date | Required, parseable `dd/MM/yyyy`, **not after today**, **≥ today − 10 days** (start of day) | `:22-38` | `select_admission_date` (+ hard-coded English suffix " (max 10 days ago)" `:17`) |
| Admission time | Required. Date+time **not in the future** | `:40-47` | `select_admission_time` |
| Membranes ruptured = "Known" | Date required, not after today. Time required. Date+time not in the future | `:49-66` | `select_sac_ruptured_date`, `sac_ruptured_future_not_allowed`, `select_sac_ruptured_time` |
| Total births (parity) | Required, **≤ 15**. IF `number`, `maxLength=2` (`R/layout/view_obstetric_form.xml:191-192`) | `:68-72` | `total_birth_count_val_txt`, `total_birth_count_limit` |
| Total miscarriages/abortions | Required, **≤ 8**. IF `maxLength=1` (`view_obstetric_form.xml:237-238`) | `:74-78` | `total_miscarriage_count_val_txt`, `miscarriage_count_limit` |
| Labour onset | Required (spontaneous/induced) | `:80-82` | `labor_onset_val_txt` |
| Active labour diagnosed date | Required, not after today | `:84-89` | `active_labor_diagnosed_date_val_txt` |
| Active labour diagnosed time | Required. Date+time **in [now − 15 h, now]** | `:91-107` | `active_labour_diagnosis` ("within last 15 hours", `strings_ezazi.xml:165`) |
| Risk factors | Required. If "Other", text is required | `:109-113` | `please_select_risk_factor`, `error_other_risk` |
| Hospital/maternity | Required. If not hospital/maternity, text is required | `:115-123` | |
| LMP | **Required**, not after today, **≥ today − 44 weeks** | `:125-139` | `select_lmp_date`, `lmp_future_not_allowed`, `lmp_range_invalid` |
| EDD | Auto-derived from LMP by Naegele (+7 d, −3 m, +1 y; `J/utilities/GregorianDateUtils.kt:41-49`). **No validation** (the ±3 weeks check is commented out, `PatientOtherInfoFragment.java:1044-1060`) | | |
| Primary doctor, rupture-membrane option | Required | `:141-147` | |
| Gravida | Auto-calculated = births + miscarriages + 1 (`AdmissionDataActivity.kt:514-517`). The field is disabled (`view_obstetric_form.xml:294-306`). Required, ≥0, **≤ 20** | `:153-161` | `error_gravida_required`, `error_gravida_negative`, `error_gravida_max_limit` |
| **Parity vs age (SOFT)** | If births + miscarriages > age(years) − 12, show the confirm dialog `parity_dialog_message`. Confirm proceeds to the gravida check | `AdmissionDataActivity.kt:159-168, 260-268` | `parity_dialog_warning`, `parity_dialog_message` |

**Not validated at all:**
- Gestational age lower bound: an LMP from last week is accepted.
- ROM relative to admission or labour onset.
- ROM lower bound in time. The legacy "EDD − 4 weeks" floor is computed but never compared (`PatientOtherInfoFragment.java:905-926`).
- Admission relative to active labour.

---

## 4. Inconsistencies, bugs and risks

### 4.1 Same field, different ranges

1. **Two constant sets.**
   - `AppConstants` (`J/app/AppConstants.java:37-53`): pulse 30-240, SBP 50-250, DBP 30-150, T 32-42.8 °C / 77-109 °F, SpO2 1-100, RR 10-80.
   - `ValidationConstants` (`ValidationConstants.kt`): pulse 30-250, SBP 30-300, DBP 20-180, T 89.6-109 °F, RR 10-80.
   - Partogram stages 1-3 use `ValidationConstants`, even though its header says "Stage 3". The vitals in `AppConstants` are now unused, apart from a commented-out block at `Adapter:291-296, 436-437`.
2. **Comments in `ValidateStage3Fields` disagree with the code** on 8 ranges:

   | Field | Comment says | Code uses |
   |---|---|---|
   | Pulse | 40-200 | 30-250 |
   | SBP | 70-200 | 30-300 |
   | DBP | 40-120 | 20-180 |
   | Woman RR | 10-60 | 10-80 |
   | Blood loss | 0-5000 | 0-3000 |
   | Newborn RR | 30-90 | 10-98 |
   | SpO2 | 50-100 | 30-100 |
   | Newborn temp | 95-107.6 | 89.6-109 |

   A product decision is needed on which set is intended.
3. **DBP without SBP.** Stage 1/2 save **passes** a DBP with an empty SBP (`ValidatePartogramFields.java:25`). Stage 3 save **blocks** it (`ValidateStage3Fields.kt:213-215`). The stage 1/2 inline watcher clears DBP only while typing, and does nothing if SBP is cleared afterwards.
4. **Two message sets for the same rule.** Stage 1/2 uses `pulse_err` / `systolic_bp_range_toast_err` / `temp_error_new`. Stage 3 uses `err_pulse_range` / `err_systolic_range` / `err_temperature_range`. The inline DBP toasts are hard-coded English (`Adapter:887, 896`), as are the infusion and strength toasts (`Adapter:797, 1020, 1256`).
5. **Display threshold labels in `RiskConcepts` disagree with the engine.**
   - Mother RR shows "<10 or >80" (`RiskConcepts.kt:133-134`), which is the validation range. The engine alerts at >30.
   - Fetal position is labelled "P (Occiput anterior)" (`:111-112`); it should be posterior.
   - The unit for contractions/10 min is "min" (`:80`); duration has no unit (`:81`).
   - No thresholds are listed for stage 3 blood loss, SpO2, newborn RR/temp, Y/N signs or complications, so those alert rows show a blank threshold.
6. **Blood loss.** The alert is at ≥500 ml (`AlertEngine:449`), but the mother complication option says "Vaginal bleeding (≥300 ml)" (`MultiSelectDropdownHandlerForDataCapture.kt:28`). A clinical review is needed.
7. **Three different aggregate alert scales.**
   - Home badge: R = 1, cervix = 2, red if >0.
   - Sort order: >3.5 / ≥0.5.
   - eLCG encounter badge: R = 2, Y = 1, >22 / ≥15.

   The eLCG badge can practically never reach 15, because Y is no longer produced and there are 18 stage 1/2 params.

### 4.2 Bugs

8. **Crash on "." or a partial decimal.** `ValidatePartogramFields.isValidParameter` calls `Double.parseDouble` with no try/catch (`:39`). `getAlertNameUpdated` calls `Integer.parseInt` / `Double.parseDouble` with no try/catch (`:237, 292, 301, 308, 315, 359, 373`). `DecimalDigitsInputFilter` allows "." alone (`DecimalDigitsInputFilter.kt:17-46`), and `saveObs` only catches `DAOException` (`DataCapture:169-175`). So a temperature of "." in stage 1/2 throws `NumberFormatException` on save. Stage 3 catches the error in its own validator, but the stage 3 alert engine does too (`:521`).
9. **Unreachable newborn toasts.** The adapter dispatches toasts by **label**. `TEMPERATURE` and `TEMPERATURE_NEWBORN` are both "Temperature (°F)", and both RR params are "Respiratory Rate (per min)" (`PartogramConstants.java:71, 89, 100, 103`). The newborn temp and RR toasts (`Adapter:396-402`) are unreachable: newborn fields show the **mother's** range (10-80, not 10-98). The alert engine and stage 3 validator also match by label and section, which is fragile under i18n. One label even contains `\n` (`PartogramConstants.java:94, 107`).
10. **"validate*" toasts do not validate.** `validateBaseLineFHR`, `validatePulse`, `validatedTemperature` and the others (`Adapter:433-445, 1283-1321, 1518-1567`) show the range message on the **first keystroke regardless of value**. They are hints, not checks.
11. **DBP cleared mid-typing.** `clearDiastolic` runs on every SBP keystroke. Typing "1" (on the way to "120") while DBP = 80 clears DBP, because 1 < 80 (`Adapter:857-873`). It also assumes DBP sits at index SBP + 1.
12. **Watchers accumulate.** `addTextChangedListener` is called on every bind (`Adapter:257, 365`), so watchers pile up on recycled views. A stale position or child capture can write a value into the wrong `ParamInfo`. This is a risk; it was not reproduced.
13. **Infusion rate > 60.** The field is cleared, but `saveInfusionRateValue(info, s.toString())` is still called with the pre-clear editable (`Adapter:1008-1011`). The save validator (`Medication.java:112-120`) catches it, but it parses with `Integer.parseInt` with no try/catch.
14. **Placenta time.** `isTimeAfterOrEqual` uses strict `after`, despite its name. It compares `HH:mm` only, with no date (`WomenDeliveryDetailsActivity.kt:574-585`). A placenta delivered after midnight (delivery 23:50, placenta 00:10) is rejected. Equal times are rejected.
15. **Birth weight** is required but has no plausibility range (e.g. 300-6000 g). Up to 99999 is accepted.
16. **Admission limits.**
    - The miscarriage `maxLength=1` allows 9, but the validator caps at 8. The births `maxLength=2` allows 99, but the cap is 15.
    - Gravida (a derived, disabled field) can fail the ≤20 cap (15 + 8 + 1 = 24) with an error on a field the user cannot edit.
    - `parseSafe` turns unparseable input into 0, which silently passes (`AdmissionValidator.kt:163`).
17. **Parity soft warning with no DOB.** `DateAndTimeUtils.getAgeInYearsOnly("")` returns 0 (`DateAndTimeUtils.java:629-630`), so allowed = −12 and the warning **always** fires. The age calculation also uses `DAY_OF_YEAR` (`:643`), which is off by one around leap years.
18. **Cervix timer date format.** The timer uses `encounter_time` parsed as `yyyy-MM-dd HH:mm:ss` UTC (`DateExt.kt:7-16`). A comment in `CardGenerationEngine.java:71` shows ISO strings like `2022-06-30T19:58:05.935+0530`. If such values exist, `parse` throws, which is unchecked in Kotlin.
19. **Clinically missing checks.**
    - Cervix dilatation decreasing (stage 1).
    - Descent ordering.
    - WHO second-stage duration alert.
    - Contractions/10 min hard range: only 0-9 via the input filter. 0 is accepted; WHO practical maximum is about 7.
    - Gestational age at admission (≥ ~20-24 weeks).
    - ROM after LMP, before or at admission.
    - Stillbirth sub-type required.

### 4.3 Locale and number format

20. **Decimal separator.** `DecimalDigitsInputFilter` only understands `'.'`. On API 26+ `TYPE_NUMBER_FLAG_DECIMAL` uses a locale-aware `DigitsKeyListener` and may emit `','`. "98," then reaches `Double.parseDouble` and crashes (see 8). This is a risk; it depends on keyboard and locale.
21. **Native digits.** `Integer.parseInt` / Kotlin `toInt()` accept Unicode decimal digits (Devanagari ०-९). `Double.parseDouble` / `toDouble()` do not. So integer vitals entered in native digits pass, decimal temperature fails, and the value would be stored as non-ASCII text in OpenMRS. No digit normalisation exists anywhere.
22. **Translations.** The app ships `values-hi-rIN`, `mr`, `bn`, `gu`, `ta`, `te`, `kn`, `ml`, `as`, `or`, `ru`. It has **no** `values-ne`, although Nepal (Bikram Sambat) is a supported region. **None of the validation or range error strings are translated**: `pulse_err`, `err_*`, `baseline_fhr_err`, `total_birth_count_limit`, `lmp_range_invalid`, `active_labour_diagnosis` and `patient_age_validation` all exist only in `values/`. Range args are formatted with `%d` / `%.1f` in the default locale.
23. **Admission date formats.** Dates are parsed with `Locale.ENGLISH` patterns `dd/MM/yyyy hh:mm a | HH:mm` (`AdmissionValidator.kt:192-203`). Delivery times use `Locale.getDefault()` `HH:mm` (`WomenDeliveryDetailsActivity.kt:576`), so behaviour is inconsistent across locales.

---

## 5. Proposal: the `@ezazi/clinical-rules` package

### 5.1 Constraints from the monorepo

- `apps/mobile` uses `react-hook-form ^7.53`, `zod ^4.0.0`, `@hookform/resolvers ^5`, `i18next ^23`.
- `apps/web` uses `react-hook-form ^7.63`, `zod ^3.25.76`, `@hookform/resolvers ^5.2`, `i18next ^25`.
- **Both apps use RHF, but they use different zod majors.** `zod@3.25` ships the v4 API at `zod/v4`, and zod 4 keeps that subpath.
- `packages/clinical-rules/` currently has only `.turbo` logs, with no `package.json`.

### 5.2 Design

Use **both** approaches, in layers:

1. **Core.** Zero runtime dependencies, pure TypeScript.
   - **Declarative rule objects** form the single source of truth. Each holds:
     - concept UUID and stage(s)
     - input constraints
     - hard range
     - required-when
     - alert predicate
     - i18n message keys
     - Android source citation, for parity tests
   - Pure functions over those objects:
     - `normalizeNumber(raw, {decimal})`: handles native digits, `,`→`.`, trimming, and rejects "." / "-" / "1.".
     - `validateField(fieldId, raw, ctx) → Issue[]`
     - `validateForm(formId, values, ctx) → Issue[]`. This runs cross-field rules and supports `mode: 'first' | 'all'`, so it can reproduce Android's first-error-only dialogs or show inline errors.
     - `alertColour(fieldId, value, ctx) → 'R' | 'G' | ''`. This must write the same `obs.comment` as Android so server, web and old devices stay compatible.
     - `visitRiskScore(latestObs, cervixHistory, now) → number`
     - `inputConstraints(fieldId)`: maxLength, maxIntegerDigits, maxFractionDigits and keyboard type, for building RN `TextInput` or web `<input>`.
   - Cross-field rules are small pure functions registered by id, with declarative metadata (`fields`, `stages`, `messageKey`). Comparisons, ordering and time windows do not fit a tiny DSL cleanly. Keep them as code, but unit-test them against the Android cases.
2. **Adapter entry `@ezazi/clinical-rules/zod`.**
   - `buildZodSchema(formId, { z, stage, ctx })` returns a `z.object` with `.superRefine` that calls `validateForm`.
   - `z` is **injected** (or imported from `zod/v4` with `peerDependencies: { zod: ">=3.25 <5" }`), so mobile (zod 4) and web (zod 3.25's v4 API) share one implementation.
   - Issues map to zod custom issues as `message: issue.key`, with `params: issue.params`.
   - Both apps use `zodResolver(schema)` from `@hookform/resolvers` v5, which supports both.
3. **Messages are i18n keys, never strings.**
   - `Issue = { code, fieldId, key: 'validation.range', params: { min, max, unit: 'unit.bpm' }, severity: 'error' | 'warning' }`.
   - The UI renders it with `t(issue.key, { ...params, min: fmt(min) })`, using `Intl.NumberFormat(locale)` so numerals and decimals are localised. Android pre-formatted English strings instead.
   - Ship `en.json` with the keys, and port the Android English strings as the defaults.
   - Use generic keys (`validation.range`, `validation.required`, `validation.lessThanField`, `validation.notFuture`, `validation.notBefore`) plus field label keys (`field.pulse`). This avoids 30 near-duplicate strings like Android's `pulse_err` / `err_pulse_range`.
4. **Soft vs hard.**
   - `severity: 'warning'` issues, such as the parity-age rule, are excluded from the zod resolver. They are returned by `validateForm(..., { includeWarnings: true })`, and the screen shows a confirm dialog.
   - Alerts are never validation. They live in a separate `alerts` table.
5. **Parity fixtures.** A `__fixtures__/android-parity.json` of (field, input, expected `ok` | key, expected colour) cases, taken from the citations above. Both apps' CI run it. Open clinical questions (the comment-vs-code ranges, blood loss 300 vs 500, second-stage alert) become `TODO(decision)` flags in the rule objects rather than silent choices.

### 5.3 Draft TypeScript shape

```ts
// packages/clinical-rules/src/types.ts
export type Stage = 1 | 2 | 3;
export type AlertColour = 'G' | 'R' | ''; // '' = not applicable (Android parity)
export type Severity = 'error' | 'warning';

export interface MessageRef {
  key: string;                                   // i18n key, e.g. 'validation.range'
  params?: Record<string, string | number>;      // raw numbers; UI formats per locale
}

export interface Issue extends MessageRef {
  code: 'required' | 'range' | 'format' | 'cross' | 'json';
  fieldId: FieldId;
  severity: Severity;
  ruleId: string;                                // stable id for tests/analytics
}

export type FieldKind = 'int' | 'decimal' | 'enum' | 'yesNo' | 'text' | 'date' | 'time' | 'json';

export interface InputConstraints {              // what Android enforced with InputFilters
  keyboard: 'number' | 'decimal' | 'text' | 'none';
  maxLength?: number;
  maxIntegerDigits?: number;
  maxFractionDigits?: number;
}

export interface NumericRange {
  min: number; max: number;                      // inclusive
  unit?: 'bpm' | 'mmHg' | 'degF' | 'perMin' | 'sec' | 'ml' | 'percent' | 'g' | 'dropsPerMin' | 'IUperL';
  message: MessageRef;                           // e.g. { key: 'validation.range', params: { field: 'field.pulse' } }
}

export type Predicate =
  | { op: 'lt' | 'lte' | 'gt' | 'gte'; value: number }
  | { op: 'in'; values: string[]; caseInsensitive?: boolean }
  | { op: 'jsonYes'; path: string }              // ongoing-complication JSON
  | { op: 'any'; of: Predicate[] };

export interface AlertRule {
  when: Predicate;                               // → 'R'
  colourOtherwise: 'G';
  score: number;                                 // contribution to VISIT_RISK
  thresholdLabel: MessageRef;                    // shown in LCG alerts list
  whoReference?: string;                         // e.g. 'WHO LCG 2020, Section 3'
}

export interface FieldRule {
  id: FieldId;
  conceptUuid: string;
  stages: Stage[];
  section: 'supportiveCare' | 'baby' | 'woman' | 'labourProgress' | 'medication' | 'sdm'
         | 'womanMonitoring' | 'newbornMonitoring' | 'delivery' | 'admission';
  kind: FieldKind;
  options?: { value: string; labelKey: string }[];
  input?: InputConstraints;
  required?: boolean | ((values: Values, ctx: RuleContext) => boolean);
  range?: NumericRange;
  alert?: AlertRule;
  source: string[];                              // Android file:line citations
  openDecision?: string;                         // TODO(decision) note
}

export interface CrossFieldRule {
  id: string;
  forms: FormId[];
  stages?: Stage[];
  fields: FieldId[];                             // fields the error attaches to (first = target)
  severity: Severity;
  check: (v: Values, ctx: RuleContext) => MessageRef | null;
  source: string[];
}

export interface RuleContext {
  stage: Stage;
  now: Date;                                     // injected → deterministic tests
  isLiveBirth?: boolean;
  patientAgeYears?: number;
  activeLabourAt?: Date;
  locale?: string;
}

export type Values = Record<string, string | undefined>;
export declare function normalizeNumber(raw: string, opts: { decimal: boolean }): number | null;
export declare function validateField(id: FieldId, raw: string | undefined, ctx: RuleContext): Issue[];
export declare function validateForm(form: FormId, v: Values, ctx: RuleContext,
  opts?: { mode?: 'first' | 'all'; includeWarnings?: boolean }): Issue[];
export declare function alertColour(id: FieldId, raw: string | undefined, ctx: RuleContext): AlertColour;
```

```ts
// packages/clinical-rules/src/zod.ts  (entry: @ezazi/clinical-rules/zod)
import type * as Z from 'zod/v4';
export function buildZodSchema(form: FormId, z: typeof Z.z, ctx: RuleContext) {
  const shape = Object.fromEntries(fieldsOf(form, ctx.stage).map(f => [f.id, z.string().optional()]));
  return z.object(shape).superRefine((v, c) => {
    for (const i of validateForm(form, v as Values, ctx, { mode: 'all' })) {
      if (i.severity !== 'error') continue;
      c.addIssue({ code: 'custom', path: [i.fieldId], message: i.key, params: i.params });
    }
  });
}
// UI: <ErrorText>{t(error.message, formatParams(error.params, locale))}</ErrorText>
```

### 5.4 Three real rules converted from Android

**Example 1: Baseline FHR (hard range + WHO alert).**
- Validation: `ValidatePartogramFields.java:41-42`, `AppConstants.java:58-59`, `strings.xml:1090`.
- Alert: `PartogramAlertEngine.java:236-244`, `AlertScoreCalculator.kt:26-36`.

```ts
export const baselineFhr: FieldRule = {
  id: 'baselineFhr',
  conceptUuid: '9d315400-538f-11e6-9cfe-86f436325720',
  stages: [1, 2],
  section: 'baby',
  kind: 'int',
  input: { keyboard: 'number', maxLength: 3 },
  range: { min: 90, max: 220, unit: 'bpm',
           message: { key: 'validation.range', params: { field: 'field.baselineFhr' } } },
  alert: {
    when: { op: 'any', of: [{ op: 'lt', value: 110 }, { op: 'gte', value: 160 }] },
    colourOtherwise: 'G',
    score: 1,
    thresholdLabel: { key: 'alert.threshold.ltOrGte', params: { lt: 110, gte: 160, unit: 'unit.bpm' } },
    whoReference: 'WHO LCG: Baseline FHR <110, ≥160',
  },
  source: ['ValidatePartogramFields.java:41-42', 'AppConstants.java:58-59', 'PartogramAlertEngine.java:236-244'],
};
```

**Example 2: Diastolic BP (field range + two cross-field rules + alert; the stage 3 behaviour adopted for all stages).**
- Range: `ValidationConstants.kt:32-33`.
- Cross rules: `ValidateStage3Fields.kt:211-230`, `ValidatePartogramFields.java:24-32`, `Adapter:880-901`.
- Alert: `PartogramAlertEngine.java:307-313, 429-433`.
- BP pair max 1: `VisitAlertProcessor.kt:44-51`.

```ts
export const diastolicBp: FieldRule = {
  id: 'diastolicBp',
  conceptUuid: '5086AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  stages: [1, 2, 3],
  section: 'woman',
  kind: 'int',
  input: { keyboard: 'number', maxLength: 3 },
  range: { min: 20, max: 180, unit: 'mmHg',
           message: { key: 'validation.range', params: { field: 'field.diastolicBp' } } },
  alert: { when: { op: 'gte', value: 90 }, colourOtherwise: 'G', score: 1, // scored as BP pair (max 1)
           thresholdLabel: { key: 'alert.threshold.gte', params: { gte: 90, unit: 'unit.mmHg' } } },
  source: ['ValidationConstants.kt:32-33', 'PartogramAlertEngine.java:307-313'],
  openDecision: 'Stage-3 comment says 40-120; code uses 20-180.',
};

export const dbpRequiresSbp: CrossFieldRule = {
  id: 'bp.diastolicRequiresSystolic',
  forms: ['partogramCard'], fields: ['diastolicBp', 'systolicBp'], severity: 'error',
  // Android: hard in stage 3 only (ValidateStage3Fields.kt:213-215); stage 1/2 only inline-cleared.
  check: v => (v.diastolicBp && !v.systolicBp) ? { key: 'validation.enterFirst', params: { field: 'field.systolicBp' } } : null,
  source: ['ValidateStage3Fields.kt:213-215', 'PartogramQueryListingAdapter.java:893-898'],
};

export const dbpLessThanSbp: CrossFieldRule = {
  id: 'bp.diastolicLessThanSystolic',
  forms: ['partogramCard'], fields: ['diastolicBp', 'systolicBp'], severity: 'error',
  check: v => {
    const d = normalizeNumber(v.diastolicBp ?? '', { decimal: false });
    const s = normalizeNumber(v.systolicBp ?? '', { decimal: false });
    return d != null && s != null && d >= s
      ? { key: 'validation.lessThanField', params: { field: 'field.diastolicBp', other: 'field.systolicBp' } } : null;
  },
  source: ['ValidatePartogramFields.java:28', 'ValidateStage3Fields.kt:224-227'],
};
```

**Example 3: Cervix "time at same dilatation" alert (time-based, scored).**
- `CervixPlotConfig.kt:4-12`, `CervixHistoryResolver.kt:9-44`, `CervixPlotEvaluator.kt:6-38`, `VisitAlertProcessor.kt:53-60`.

```ts
export const cervixActionThresholdHours: Record<number, number> = { 5: 6, 6: 5, 7: 3, 8: 2.5, 9: 2 };

export const cervixProgressAlert = {
  id: 'cervix.timeAtSameDilatation',
  conceptUuid: '9d316ab5-538f-11e6-9cfe-86f436325720',
  stages: [1] as Stage[],                        // skipped once stage 3 has started
  score: 2,                                      // Android RED_SCORE
  thresholdLabel: { key: 'alert.threshold.cervixHours' },
  whoReference: 'WHO LCG: 5cm≥6h, 6≥5h, 7≥3h, 8≥2.5h, 9≥2h',
  source: ['CervixPlotConfig.kt:4-12', 'CervixHistoryResolver.kt:9-44', 'CervixPlotEvaluator.kt:6-38'],
  /** history sorted by card (encounter) time ascending; values '5'..'10' or 'P' */
  evaluate(history: { value: string; at: Date }[], now: Date): { colour: AlertColour; score: number } {
    if (!history.length) return { colour: '', score: 0 };
    const last = history[history.length - 1];
    const cm = Number.parseInt(last.value, 10);
    const limit = cervixActionThresholdHours[cm];
    if (limit === undefined) return { colour: 'G', score: 0 };   // 10 / 'P' → no alert
    let start = last.at;
    for (let i = history.length - 2; i >= 0 && history[i].value === last.value; i--) start = history[i].at;
    const hours = (now.getTime() - start.getTime()) / 3_600_000;
    return hours >= limit ? { colour: 'R', score: 2 } : { colour: 'G', score: 0 };
  },
};
```

**Bonus: admission parity soft warning.** This shows how `severity: 'warning'` works.
- `AdmissionDataActivity.kt:159-168`, `strings_ezazi.xml:160`.

```ts
export const parityVsAge: CrossFieldRule = {
  id: 'admission.parityVsAge', forms: ['admission'], severity: 'warning',
  fields: ['totalBirths', 'totalMiscarriages'],
  check: (v, ctx) => {
    if (ctx.patientAgeYears == null) return null;   // FIX vs Android: no DOB → don't always warn
    const total = (normalizeNumber(v.totalBirths ?? '', { decimal: false }) ?? 0)
                + (normalizeNumber(v.totalMiscarriages ?? '', { decimal: false }) ?? 0);
    return total > ctx.patientAgeYears - 12 ? { key: 'admission.parityWarning' } : null;
  },
  source: ['AdmissionDataActivity.kt:159-168'],
};
```

### 5.5 Recommended decisions to raise with the team

These should not be silently changed.

1. **Ranges.** Choose a single physiological range set, since the code and its comments disagree (§4.1-2). Use one set for all stages, and record the choice in `openDecision`.
2. **DBP without SBP.** Make "DBP requires SBP" hard in every stage. Android blocks it only in stage 3.
3. **Second-stage alert.** Add the WHO alert (≥3 h nulliparous / ≥2 h multiparous; needs parity from admission). Also add cervix-not-decreasing and descent-ordering as **warnings**.
4. **Birth weight.** Add a plausibility range (e.g. 300-6000 g). Fix the placenta-time rule so it allows crossing midnight and uses ≥.
5. **Numbers.** Normalise native digits and decimal commas in the core, and always store ASCII and `.` in obs values, for server and Android compatibility.
6. **Keep `obs.comment` values byte-identical.** Use `G` / `R` / `""` so mixed fleets (Android and RN) and the doctor web stay consistent. Treat `Y` as legacy, read-only.
7. **Unify aggregate scales.** The eLCG badge (>22 / ≥15) should be redesigned or dropped, because no `Y` values are produced any more.
