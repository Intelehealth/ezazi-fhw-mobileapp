# B — Partogram constants & field population (Android → shared clinical-rules package)

Source: `Intelehealth/elcg-fhw-mobileapp` @ `ezazi_sprint_47_whitelabel_master` (8185b00), read-only.
Paths below are relative to `app/src/main/java/org/intelehealth/ezazi/` unless they start with `res/`.

**What the stage names mean.** Android uses `STAGE_1 = 1`, `STAGE_2 = 2`, `STAGE_3 = 3` (`partogram/PartogramConstants.java:30-33`). The RN UI numbers them differently:

| UI stage | Android | What it is | Where it is defined |
|---|---|---|---|
| Stage 1 | `STAGE_1` | Active first stage (cards `Stage1_HourN_1/2`, 30-min cadence, max 15 h) | `PartogramConstants.getSectionParamInfoMasterMap(1)` |
| Stage 2 | `STAGE_2` | Second stage (cards `Stage2_HourN_1..4`, 15-min cadence, max 5 h) | `getSectionParamInfoMasterMap(2)` (the same builder with a stage branch) |
| Stage 3 | (none) | Delivery details form, filled once | `stage3/Utils/DeliveryDetailsConcept.kt`, `stage3/Utils/DeliveryDetailsUIController.kt`, `stage3/activities/WomenDeliveryDetailsActivity.kt` |
| Stage 4 | `STAGE_3` | Early postpartum monitoring (cards `Stage3_Hour1_1..Hour4_1`, 8 cards) | `PartogramConstants.getStage3SectionMap()` |

---

## 1. How the constants are structured

### 1.1 Input-type codes (`PartogramConstants.java:14-35`)

| Code | Constant | How the adapter renders it (`partogram/adapter/PartogramQueryListingAdapter.java`) |
|---|---|---|
| `A` | `DROPDOWN_SINGLE_SELECT_TYPE` | Tappable TextView that opens a `SingleChoiceDialogFragment`. Shows `options[i]` and stores `values[i]` (`:901-949`) |
| `B` | `DROPDOWN_MULTI_SELECT_TYPE` | **No field uses it.** The adapter branch is commented out (`:205-210`). The save path still handles it (`PartogramDataCaptureActivity.java:603-622`) |
| `A1` | `AUTOCOMPLETE_SUGGESTION_EDITTEXT` | AutoComplete over `R.array.medications` (`:240-273`). **No field uses it** |
| `C` | `INPUT_TXT_TYPE` | Free text (`:307-321`). Supervisor Doctor gets `FirstLetterUpperCaseInputFilter`. A dead branch gives concept `9d316d82…` (Oxytocin) `LengthFilter(200)` |
| `D` | `INPUT_TXT_2_CHR_TYPE` | Not rendered (falls through to nothing). Unused |
| `E` | `INPUT_INT_1_DIG_TYPE` | Number, max length 1 |
| `F` | `INPUT_INT_2_DIG_TYPE` | Number, max length 2. Unused |
| `G` | `INPUT_INT_3_DIG_TYPE` | Number, max length 3 (the default `else`, `:344-347`) |
| `H` | `INPUT_DOUBLE_4_DIG_TYPE` | Decimal: `LengthFilter(5)` plus `DecimalDigitsInputFilter(3,1)` (`:324-333`) |
| `I` | `RADIO_SELECT_TYPE` | The layout depends on the concept: IV / Oxytocin / Medicine / Plan / Assessment / Ongoing-complication have their own layouts, and everything else gets a generic Yes/No (`:179-204`) |
| `J` | `INPUT_INT_4_DIG_TYPE` | Number, max length 4 |

Other constants: `SECTION_LIST` (`:43-52`), `infusionStatus = {"Started","Continued","Stopped"}` (`:54`) and the `AccessMode {WRITE, EDIT, READ}` enum (`:37-41`).

### 1.2 `ParamInfo` (`partogram/model/ParamInfo.java`) mixes definition and runtime state

- **Definition fields:** `paramSectionName`, `paramName` (the English display label, also used as an identity key elsewhere), `paramDateType` (the type code), `options[]` (labels), `values[]` (stored codes), `radioOptions[]`, `status[]`, `conceptUUID`.
- **Schedule flags:** `isHalfHourField`, `isFifteenMinField`, `isOnlyOneHourField`, `isFiveHourField` (actually means every 4 h), `eachEncounterField`.
- **Runtime state:** `capturedValue`, `checkedRadioOption` (YES/NO/NO_VALUE), `medication`, `medicines`, `ivFluidsList`, `oxytocinList`, `plansList`, `assessmentsList`, `deletedMedicines`, `deletedPlans`, `prescribedMedicines`, `createdDate`, `obsUuid`.
- **Dead fields:** `currentStage` is set but never read, and `radioOptions` (set only for IV fluid) is never read. A grep finds no readers of `getCurrentStage()` or `getRadioOptions()`.
- The **copy constructor** (`:620-642`) copies name, type, section, stage, `eachEncounterField`, concept, options and values. It **does not copy** `radioOptions`, `status` or any of the schedule flags. Only stage 4 uses it today (`PartogramDataCaptureActivity.java:1301`), so the omission is latent. It would break IV and Oxytocin status options if those fields were ever copied.
- `PartogramItemData` (`partogram/model/PartogramItemData.java`) is just `{sectionName, List<ParamInfo>}`.

### 1.3 The `Params` enum (`PartogramConstants.java:56-118`)

`Params` maps a name to a pair of display label (`value`) and `conceptId`. It has 46 entries. The builder methods use it **only partly**:
- In stage 1 and 2, most `setConceptUUID(...)` calls repeat the UUID as a **string literal** (for example `:132`, `:142`) instead of using `Params.X.conceptId`. Several `setParamName` calls also use literals (`"Urine protein"` `:272`, `"Contractions per 10 min"` `:298`, `"Oxytocin (U/L, drops/min)"` `:355`, `"Medicine"` `:367`, `"Assessment"` `:409`, `"Plan"` `:419`, `"Supervisor Doctor"` `:446`).
- Stage 4 (`getStage3SectionMap`) uses `Params.X.value` and `Params.X.conceptId` consistently. The one exception is `"Temperature (°F)"` (`:537`).
- These `Params` entries are **never placed on a form**: `PRESCRIBED_OXYTOCIN`, `PRESCRIBED_MEDICINE`, `PRESCRIBED_IV_FLUID` (they are read only for print and history), `ASSESSMENT` and `PLAN` (literals are used instead).

### 1.4 Builder: `getSectionParamInfoMasterMap(int stage)` (`:120-481`)

- It returns a `TreeMap<String, List<ParamInfo>>`. A TreeMap is **alphabetically ordered**, so the Activity does not iterate it. It loops over `SECTION_LIST` instead, which fixes the display order (`PartogramDataCaptureActivity.java:1019`, `:1065`, `:1106`).
- Stage branching happens inside the field code: Cervix (`:320-326`) and Descent (`:339-344`) differ between stages 1 and 2.
- **Wasted work for stage 4:** the whole stage-1/2 map is built first, then thrown away (`:476-478`). It also creates `new SessionManager(...)` on every call (`:123`), and the Activity calls the builder once per field per loop (for example `:1022-1039`), which is roughly 5×26 rebuilds per screen.
- Section `"Action"` → `"Birth Outcome"` (concept `23601d71…`, type C, `:466-473`) is put in the map but is **not in `SECTION_LIST`**, so it is never rendered. This is a dead field.
- `"Initials"` (concept `165171AAAA…`, `:454-463`) is commented out. The save loop still skips `paramName == "Initial"` (`PartogramDataCaptureActivity.java:467`).
- Stage 4 map (`:483-852`): a TreeMap with a comparator that puts `"Woman Monitoring"` first, then alphabetical order (so `"Newborn Monitoring"` comes second).

---

## 2. Complete field inventory

**Labels are not localised anywhere in partogram capture.** Every field label, section title and option label is a hard-coded English Java literal. None of them is a string resource (searching `res/values*/strings*.xml` for "Supportive care", "Baseline FHR", "Woman Declines", "Occiput", "Proteinuria", "Suckling" or "Hematoma" returns nothing). The only localised partogram strings are validation and error messages. The **delivery form** uses string resources for labels (`res/layout/activity_women_delivery_details.xml`), but its option arrays (`res/values/arrays_ezazi.xml`) exist only in the default locale. Those labels have no `hi` translations either (for example `label_birth_weight`, `amtsl_label`, `gestation_weeks` are absent from `values-hi-rIN`). **There is no Nepali resource folder** (`values-ne*` does not exist). The `elcgNepal` flavour only overrides app name, notification and country strings. So for the RN app, every i18n key below is new, and the English baseline is the Android literal.

The "Proposed id / i18n key" column is my suggestion. It does not exist in Android.

### 2.1 Stage 1 and Stage 2 (26 rendered fields; the same concepts in both stages)

| # | Section (`SECTION_LIST`) | Proposed id | Android label (literal) | Concept UUID | Type | Options (label → **stored value**) | Input constraint / unit | Def. (file:line) |
|---|---|---|---|---|---|---|---|---|
| 1 | Supportive care | `companion` | Companion | `5090AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` ⚠ | A | Yes→`Y`, No→`N`, Woman Declines→`D` | — | `:126-134` |
| 2 | Supportive care | `painRelief` | Pain relief | `9d313f72-538f-11e6-9cfe-86f436325720` | A | Yes→`Y`, No→`N`, Woman Declines→`D` | — | `:136-144` |
| 3 | Supportive care | `oralFluid` | Oral Fluid | `9d31451b-538f-11e6-9cfe-86f436325720` | A | Yes→`Y`, No→`N`, Woman Declines→`D` | — | `:146-154` |
| 4 | Supportive care | `posture` | Posture | `9d3148b1-538f-11e6-9cfe-86f436325720` | A | Supine→`SP`, Mobile→`MO` | — | `:156-164` |
| 5 | Baby | `baselineFhr` | Baseline FHR | `9d315400-538f-11e6-9cfe-86f436325720` | G | — | int ≤3 digits, bpm | `:171-178` |
| 6 | Baby | `fhrDeceleration` | FHR Deceleration | `9d31573c-538f-11e6-9cfe-86f436325720` | A | No→`N`, Early→`E`, Late→`L`, Variable→`V` | — | `:180-189` |
| 7 | Baby | `amnioticFluid` | Amniotic Fluid | `9d3160a6-538f-11e6-9cfe-86f436325720` | A | I (Intact)→`I`, C (Clear fluid)→`C`, M+ (Meconium stained fluid-Nonsignificant)→`M+`, M++ (…-Medium)→`M++`, M+++ (…-Thick)→`M+++`, B (Blood stained)→`B` | — | `:191-200` |
| 8 | Baby | `fetalPosition` | Fetal Position | `9d316387-538f-11e6-9cfe-86f436325720` | A | A (Occiput anterior)→`A`, P (Occiput posterior)→`P`, T (Occiput transverse)→`T` | — | `:202-210` |
| 9 | Baby | `caput` | Caput | `9d316761-538f-11e6-9cfe-86f436325720` | A | 0 (None)→`0`, +→`+`, ++→`++`, +++ (Marked)→`+++` | — | `:212-220` |
| 10 | Baby | `moulding` | Moulding | `9d316823-538f-11e6-9cfe-86f436325720` | A | 0 (None)→`0`, + (Sutures apposed)→`+`, ++ (Sutures overlapped but reducible)→`++`, +++ (Sutures overlapped but not reducible)→`+++` | — | `:222-231` |
| 11 | Woman | `pulse` | Pulse | `5087AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | G | — | int ≤3, bpm | `:238-244` |
| 12 | Woman | `systolicBp` | Systolic BP | `5085AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | G | — | int ≤3, mmHg | `:246-252` |
| 13 | Woman | `diastolicBp` | Diastolic BP | `5086AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | G | — | int ≤3, mmHg | `:254-260` |
| 14 | Woman | `temperature` | Temperature (°F) | `5088AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` ⚠ | H | — | decimal 3.1, **°F** (the code comment wrongly says "centigrade", `:264`) | `:262-268` |
| 15 | Woman | `urineProtein` | Urine protein | `9d3168a7-538f-11e6-9cfe-86f436325720` | A | No Proteinuria (P-)→`Negative`, Trace of Proteinuria (P Trace)→`Trace`, P1+→`P1+`, P2+→`P2+`, P3+→`P3+`, P4+→`P4+` | — | `:270-279` |
| 16 | Woman | `urineAcetone` | Urine Acetone | `968f9bc2-b33d-4daf-b59f-79d9a899e018` | A | No Acetonuria (A-)→`Negative`, Trace of Acetonuria (A Trace)→`Trace`, A1+…A4+→same | — | `:281-289` |
| 17 | Labour Progress | `contractionsPer10Min` | Contractions per 10 min | `9d316929-538f-11e6-9cfe-86f436325720` | E | — | int, 1 digit (0-9) | `:296-303` |
| 18 | Labour Progress | `contractionDuration` | Duration of contractions | `9d3169af-538f-11e6-9cfe-86f436325720` | G | — | int ≤3, seconds | `:305-312` |
| 19 | Labour Progress | `cervix` | Cervix Plot[X] | `9d316ab5-538f-11e6-9cfe-86f436325720` | A | **Stage 1:** 10,9,8,7,6,5 (label = value). **Stage 2:** Pushing→`P`, 10→`10` | cm | `:314-329` |
| 20 | Labour Progress | `descent` | Descent Plot[O] | `9d316d41-538f-11e6-9cfe-86f436325720` | A | 5,4,3,2,1,0 (label = value) | fifths palpable | `:331-344` |
| 21 | Medication Administration | `oxytocin` | Oxytocin (U/L, drops/min) | `9d316d82-538f-11e6-9cfe-86f436325720` | I (composite) | Yes/No radio. On Yes: strength, infusion rate, infusion status ∈ {Started, Continued, Stopped} | see §2.2 | `:350-362` |
| 22 | Medication Administration | `medicine` | Medicine | `c38c0c50-2fd2-4ae3-b7ba-7dd25adca4ca` | I (composite list) | Yes/No. On Yes: list of medicines (§2.2) | — | `:365-374` |
| 23 | Medication Administration | `ivFluids` | IV Fluids | `98c5881f-b214-4597-83d4-509666e9a7c9` | I (composite) | Yes/No. On Yes: type ∈ {Ringer Lactate, Normal Saline, Dextrose 5% (D5), Other IV Fluid* → `Other`}, rate, status | see §2.2 | `:376-387` |
| 24 | Shared Decision Making | `assessment` | Assessment | `67a050c1-35e5-451c-a4ab-fff9d57b0db1` ⚠ | I (note list) | options Yes/No are declared but no radio is rendered. Opens a list of free-text notes | — | `:407-415` |
| 25 | Shared Decision Making | `plan` | Plan | `162169AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` ⚠ | I (note list) | free-text notes list | — | `:417-424` |
| 26 | Shared Decision Making | `supervisorDoctor` | Supervisor Doctor | `7a9cb7bc-9ab9-4ff0-ae82-7a1bd2cca93e` | C | — | text, first letter upper-cased (`Adapter:311-312`) | `:444-451` |
| — | Action (never rendered) | `birthOutcome` | Birth Outcome | `23601d71-50e6-483f-968d-aeef3031346d` | C | — | — | `:466-473` (**dead**) |
| — | Initials (commented out) | — | Initial | `165171AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | C | — | — | `:454-463` (**dead**) |

⚠ = concept collision. See §6.

#### 2.1.1 Behaviour per field in stages 1 and 2

The schedule flags come from `PartogramConstants`. The card rules that read them are in §3.

| Field | Flags (stage 1) | Flags (stage 2) | Save-time validation (`PartogramDataCaptureActivity.saveObs`) | Range hint toast (adapter) | Stored obs `value` | `obs.comment` |
|---|---|---|---|---|---|---|
| companion, painRelief, oralFluid, posture | onlyOneHour | onlyOneHour | — | — | `values[i]` code | alert `G/Y/R` from `PartogramAlertEngine.getAlertNameUpdated` (`:900-901`) |
| baselineFhr | halfHour + fifteenMin | same | 90–220 (`AppConstants.MINIMUM/MAXIMUM_BASELINE_FHR`, `app/AppConstants.java:58-59`). Error `R.string.baseline_fhr_err` | same text | digits | alert |
| fhrDeceleration | halfHour + fifteenMin | same | — | — | code | alert |
| amnioticFluid, fetalPosition, caput, moulding | fiveHour | fiveHour | — | — | code | alert (amnioticFluid is never alerted, bug B-3) |
| pulse | fiveHour | fiveHour | 30–250 (`ValidationConstants.WOMAN_PULSE_*`, `partogram/utils/ValidationConstants.kt:24-25`). `R.string.pulse_err` | same | digits | alert |
| systolicBp | fiveHour | fiveHour | 30–300. `R.string.systolic_bp_range_toast_err` | same | digits | alert |
| diastolicBp | fiveHour | fiveHour | 20–180 **and < systolic** (`ValidatePartogramFields.java:247-255`). `R.string.diastolic_bp_range_toast_err`. The adapter also clears the diastolic value if systolic is empty or ≤ diastolic (`Adapter:857-899`, toasts are hard-coded English) | same | digits | alert |
| temperature | fiveHour | fiveHour | 89.6–109.0 °F (`ValidationConstants:30-31`). `R.string.temp_error_new` | same | decimal string | alert |
| urineProtein, urineAcetone | fiveHour | fiveHour | — | — | code | alert |
| contractionsPer10Min | halfHour + fifteenMin | same | — | — | digit | alert |
| contractionDuration | halfHour + fifteenMin | same | 0–100 (`AppConstants:55-56`). `R.string.contraction_duration_err` | same | digits | alert |
| cervix | fiveHour | **fifteenMin** | — | — | code | alert (default `G`) |
| descent | fiveHour | **fifteenMin** | — | — | code | alert (default `G`) |
| oxytocin | eachEncounter | eachEncounter | If Yes: strength present, rate 5–60, status present (`Medication.isValidOxytocin`, `partogram/model/Medication.java:108-120`). `R.string.error_oxytocin` | strength 1–10 (`Adapter:1250-1257`), rate 5–60 (`:1000-1011`), hard-coded English toasts | JSON `{"strength","infusionRate","infusionStatus"}`, or the literal `"No"` | alert |
| medicine | eachEncounter | eachEncounter | If Yes: ≥1 medicine (`ParamInfo.isValidMedicine`, `:268-280`). `R.string.error_medicine` | — | **One obs per medicine**: pipe format `Form \| Name \| Strength \| Dosage::Unit \| Frequency \| Route \| Duration::Unit [\| Remark]` (`partogram/model/Medicine.java:163-176`), or `"No"` | `""` |
| ivFluids | eachEncounter | eachEncounter | If Yes: type present, rate 5–60, status present (`Medication.isValidIVFluid`). `R.string.error_iv_fluid` | rate 5–60 | JSON `{"type","otherType","infusionRate","infusionStatus"}`, or `"No"` | alert |
| assessment | eachEncounter | eachEncounter | — | — | **One obs per note** (free text) | — |
| plan | eachEncounter | eachEncounter | — | — | one obs per note | — |
| supervisorDoctor | eachEncounter | eachEncounter | — | — | text | alert default `G` |

**Mandatory (stages 1/2):** no field is mandatory. An empty save is allowed, because the empty-list check is commented out (`PartogramDataCaptureActivity.java:703-709`). Two kinds of conditional mandatory apply:
- Oxytocin, IV fluids and Medicine require their details when Yes is selected.
- Diastolic requires systolic, both in the adapter and in `ValidatePartogramFields`.

**Implicit default:** Oxytocin, IV Fluids and Medicine radios **default to No** (`handleRadioCheckListener(..., defaultNo=true)`, `Adapter:582`, `:660`, `:1170`, `:1085-1090`). The save then writes an explicit `"No"` obs for each (`createNoResponseObs`, `PartogramDataCaptureActivity.java:866-879`). **So every saved card in stages 1/2 carries 3 "No" obs** unless the user switches to Yes.

#### 2.2 Composite sub-fields (stored inside one obs or as a list of obs)

| Parent | Sub-field | Stored key / format | Options / constraint | Source |
|---|---|---|---|---|
| oxytocin | strength | JSON `strength` (string; on read-back the app appends `" (U/L)"` to the in-memory value, `ParamInfo.java:430-433`, and strips it again in the adapter `:1332-1334`) | decimal, 1–10, `DecimalDigitsInputFilter(2,2)` | `Adapter:1215-1265` |
| oxytocin | infusionRate | JSON `infusionRate` | int, `LengthFilter(2)` (its `LengthFilter(200)` is overridden), 5–60 drops/min | `Adapter:980-1017` |
| oxytocin | infusionStatus | JSON `infusionStatus` | Started / Continued / Stopped (`PartogramConstants.infusionStatus`). Prescribed values may arrive as `start/continue/stop` (`ParamInfo.java:401-414`) | `Adapter:1038-1055`, `:1274-1281` |
| ivFluids | type / otherType | JSON `type` ∈ {Ringer Lactate, Normal Saline, Dextrose 5% (D5), `Other`}. `otherType` holds free text (≤20 chars, first letter upper-cased) | dialog `DialogIvfluidOptionsBinding` | `Adapter:749-855` |
| ivFluids | infusionRate / infusionStatus | as for oxytocin | | |
| medicine | form, name, strength, dosage, dosageUnit, frequency, route, duration, durationUnit, remark | pipe string (see above) | arrays `medicine_form`, `medicine_strength`, `dose_units`, `medicine_routes`, `medicine_frequencies`, `medicine_duration_units` (`res/values/arrays_ezazi.xml`). Required: name, strength, dosage, dosageUnit, form, route (`Medicine.isValidMedicine`) | `ui/prescription/fragment/NewMedicineFragment.kt:211-273` |
| assessment / plan | note text | raw string per obs | `NewPlanFragment` | `ui/prescription/fragment/NewPlanFragment.kt` |

### 2.3 Stage 4 = Android `STAGE_3`, early postpartum (25 fields)

Every field is `eachEncounterField`, so all of them appear on all 8 cards. The **Newborn section is hidden unless the Birth Type obs equals "LIVE BIRTH"** (case-insensitive, `PartogramDataCaptureActivity.java:1226-1265`, `:1291-1295`). Validation is in `partogram/utils/ValidateStage3Fields.kt`. **Every field is optional**, but anything entered is range-checked (`:16-23`).

| # | Section | Proposed id | Android label | Concept UUID | Type | Options → stored | Validation (save) | Def. line |
|---|---|---|---|---|---|---|---|---|
| 1 | Woman Monitoring | `pp.mother.pulse` | Pulse | `5087AAAA…` (same as stage 1) | G | — | 30–250 (`err_pulse_range`) | `:498-508` |
| 2 | Woman Monitoring | `pp.mother.systolicBp` | Systolic BP | `5085AAAA…` | G | — | 30–300 (`err_systolic_range`) | `:510-520` |
| 3 | Woman Monitoring | `pp.mother.diastolicBp` | Diastolic BP | `5086AAAA…` | G | — | requires systolic (`err_enter_systolic_first`), 20–180 (`err_diastolic_range`), < systolic (`err_diastolic_less_than_sys`) | `:522-532` |
| 4 | Woman Monitoring | `pp.mother.temperature` | Temperature (°F) | `5088AAAA…` | H | — | 89.6–109.0 (`err_temperature_range`) | `:534-544` |
| 5 | Woman Monitoring | `pp.mother.respiratoryRate` | Respiratory Rate (per min) | `5242AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | G | — | 10–80 (`err_rr_range`) | `:546-556` |
| 6 | Woman Monitoring | `pp.mother.bloodLoss` | Blood loss (ml) | `585c2f4a-16d3-4fd7-8b50-2927e14ca379` | J | — | 0–3000 (`err_blood_loss_range`) | `:558-568` |
| 7 | Woman Monitoring | `pp.mother.uterusContracted` | Uterus contracted | `13de11c4-76cc-4851-8b37-513cee310c93` | I (Y/N) | Yes→`Y`, No→`N` | — | `:570-582` |
| 8 | Woman Monitoring | `pp.mother.urinePassed` | Urine passed in 2 hours | `cb6ee6f9-6476-4b44-adac-8e85798a716c` | I (Y/N) | Yes/No (**no `values[]`**; the save path still maps to `Y`/`N`) | — | `:584-595` |
| 9 | Woman Monitoring | `pp.mother.hematoma` | Hematoma | `afd25b45-cb3f-4e77-8c3d-8b8f6cc83944` | I (Y/N) | `Y`/`N` | — | `:597-609` |
| 10 | Woman Monitoring | `pp.mother.ongoingComplications` | Any signs of ongoing \ncomplications | `caa174fc-5889-443e-b53d-701fb2e85c23` | I → conditional multi-select | Yes/No. **Yes ⇒** multi-select {Vaginal bleeding (≥300 ml), Fever (Temp ≥99.5 °F), High blood pressure, Moderate pallor, Severe pallor, Other}. **Other ⇒** free text | Yes needs ≥1 item (`select_mother_complication_error`). Other needs text (`specify_other_mother_complication_error`) | `:611-632` (options live in `partogram/utils/MultiSelectDropdownHandlerForDataCapture.kt:25-44`) |
| 11 | Woman Monitoring | `pp.mother.assessment` | Assessment | `67a050c1-…` ⚠ (**same as stage-1 Assessment**) | C | — | — | `:634-644` |
| 12 | Woman Monitoring | `pp.mother.plan` | Plan | `5991aeaf-c4c3-457d-ada1-334d90c545fc` | C | — | — | `:646-656` |
| 13 | Newborn Monitoring | `pp.newborn.grunting` | Grunting | `694d18a3-8163-43ba-9ac8-cf07a8c84b6b` | I (Y/N) | `Y`/`N` | — | `:667-679` |
| 14 | Newborn Monitoring | `pp.newborn.chestIndrawing` | Chest indrawing | `5d9c44df-eb2b-435b-aac9-ee6b83ee6d27` | I | `Y`/`N` | — | `:681-693` |
| 15 | Newborn Monitoring | `pp.newborn.fastBreathing` | Fast breathing | `9d2ebbfd-538f-11e6-9cfe-86f436325720` | I | `Y`/`N` | — | `:695-707` |
| 16 | Newborn Monitoring | `pp.newborn.respiratoryRate` | Respiratory Rate (per min) | `e642e4a6-2799-488f-9f95-eec27a3bb756` | G | — | 10–98 (`err_nb_rr_range`) | `:709-719` |
| 17 | Newborn Monitoring | `pp.newborn.spo2` | SPO2 (%) | `ef9490bc-b039-45bc-98a8-34d55b750e04` | G | — | 30–100 (`err_nb_spo2_range`) | `:721-732` |
| 18 | Newborn Monitoring | `pp.newborn.feetWarm` | Feet (warm) | `d16058b1-8756-4db2-bf71-834466e1f436` | I | `Y`/`N` | — | `:734-746` |
| 19 | Newborn Monitoring | `pp.newborn.temperature` | Temperature (°F) | `5c74ba33-b194-4a1a-b6e8-cfca07d2a593` | H | — | 89.6–109.0 (`err_nb_temp_range`) | `:748-758` |
| 20 | Newborn Monitoring | `pp.newborn.skinCyanosed` | Colour of the skin (Cyanosed) | `641cf6ac-ce38-42ca-9672-d30dce1c56de` | I | `Y`/`N` | — | `:760-772` |
| 21 | Newborn Monitoring | `pp.newborn.cordOozing` | Umbilical cord oozing | `995ab5c8-76a0-4e3c-ac70-2270fdbc14a8` | I | `Y`/`N` | — | `:774-786` |
| 22 | Newborn Monitoring | `pp.newborn.sucklingFeeding` | Suckling & Feeding | `1a49a4ef-ad20-4cd8-b176-06eb6fbf9971` | A | Not yet breastfed→`Not yet breastfed`, Yes→`Y`, No→`N` | — | `:788-800` |
| 23 | Newborn Monitoring | `pp.newborn.ongoingComplications` | Any signs of ongoing \ncomplications | `820ae093-d3ab-402a-9a81-279963cf9dc8` | I → conditional multi-select | Yes ⇒ {Respiratory distress, Hypothermia, Sepsis, Poor feeding, Other}. Other ⇒ text | as for the mother (`select_newborn_complication_error`, `specify_other_newborn_complication_error`) | `:802-822` |
| 24 | Newborn Monitoring | `pp.newborn.assessment` | Assessment | `15fc4eca-7635-4e7c-baa4-20c250cfe62a` | C | — | — | `:824-834` |
| 25 | Newborn Monitoring | `pp.newborn.plan` | Plan | `a79853d9-e45e-41b2-8473-b19e5cae66cb` | C | — | — | `:836-846` |

**How ongoing complications are stored** (`MultiSelectDropdownHandlerForDataCapture.kt:183-206`, `stage3/Utils/OngoingComplicationMotherAndBabyHandler.kt:116-153`). The value is a single JSON string, stored as-is:
`{"any ongoing complication":"yes"|"no","complications":"Fever (Temp ≥99.5 °F), Other","other value":"…"}`
The `"other value"` key is present only when Other is selected. The **English option labels are the stored data.** The `options/values` declared on `ParamInfo` (`Y`/`N`) are unused for these two fields.

### 2.4 Stage 3 (UI) = delivery details form (19 concepts, filled once, no edit/prefill)

It is saved as a `DELIVERY_OUTCOME_STAGE3` encounter (`c5f95c0f-a499-4792-9ee0-ff138d8df425`). The concepts are in `stage3/Utils/DeliveryDetailsConcept.kt:3-24`, the obs mapping in `stage3/db/DeliveryDetailsObsMapper.kt:101-150`, and the validation in `stage3/activities/WomenDeliveryDetailsActivity.kt:119-331`. **Stored values are the English display strings** taken from `res/values/arrays_ezazi.xml`. The arrays are not translated today. If they ever were, the stored data would change language.

| # | Section | Proposed id | Label (string res) | Concept UUID | Input | Options (= stored value) | Mandatory | Conditional / notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Woman delivery | `delivery.date` | `label_date_of_delivery` | `79a1d8d7-b224-40f4-8d99-80e2936c96e3` | date picker (Gregorian, or a Bikram Sambat wheel when `AppRegion.usesBikramSambat()`) | stored as Gregorian `dd/MM/yyyy` | **Yes** | must be before now (to the minute) and after Active-Labour-Diagnosed (`:146-194`) |
| 2 | Woman delivery | `delivery.time` | `label_time_of_delivery` | `8b30dda2-ac0a-4031-a7d1-1b72c6dae5fe` | time picker, 24 h | `HH:mm` | **Yes** | |
| 3 | Woman delivery | `delivery.mode` | `label_mode_of_delivery` | `57ca9fc6-82c6-487c-b05e-83bb4d2d589e` | dropdown | Normal Vaginal Delivery; …with Episiotomy; Ventouse Assisted Vaginal Delivery; Forceps Assisted Vaginal Delivery; Other (`mode_of_delivery_array`) | **Yes** | Other ⇒ free text is mandatory. Stored as `"Other - <text>"` (`DeliveryDetailsUIController.handleOtherField`, `:424-442`) |
| 4 | Woman delivery | `delivery.perinealTear` | `label_perineal_tear` | `123620AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Yes/No radio | `Yes` / `No` | **Yes** | |
| 5 | Woman delivery | `delivery.perinealTearDegree` | `label_degree_of_perineal_tear` | `239be4e8-2616-46f5-a20d-2b87bb319675` | dropdown | First/Second/Third/Fourth Degree (`perineal_tear_degree`) | when tear = Yes | visible only when tear = Yes |
| 6 | Placenta | `delivery.placentaMembraneStatus` | `label_check_placenta_membranes` | `1199f2fc-cc5f-4b87-99f1-6b335b1636a1` | dropdown | Complete, Retained (`placenta_and_membranes`) | **Yes** | |
| 7 | Placenta | `delivery.placentaTime` | `time_placenta_delivery` | `1bb64c6f-b347-4938-bdb0-1bad637817fb` | time | `HH:mm` | **Yes** | must be strictly after the delivery time (`:235-245`; no midnight rollover) |
| 8 | Placenta | `delivery.placentaCordAbnormality` | `placental_cord_abnormality` | `59e08937-9b1f-4d26-b46a-7f0cf0752f15` | Yes/No + text | `No`, or `"Yes - <text>"` | optional | Yes ⇒ text mandatory |
| 9 | Placenta | `delivery.amtsl` | `amtsl_label` | `cc089bec-500e-4c58-971e-9ee4d6366f0d` | multi-select | None; Oxytocin 10 IU IM; Oxytocin 10 IU slow IV; Misoprostol 200/400/600 µg Oral; Tranexamic acid 1 g slow IV; Methylergometrine Injection; Carbetocin 100 µg IM; Carbetocin 100 µg IV; Other (`amtsl_options`) | **Yes** | comma-joined. Other ⇒ text mandatory. Stored as `"A, B, Other - <text>"` |
| 10 | Newborn | `delivery.birthType` | `label_type_of_birth` | `24b353cf-3cc0-4503-b592-b079512067da` | dropdown | Live Birth, Stillbirth (`types_of_birth`) | **Yes** | Stillbirth ⇒ type of stillbirth (Fresh / Macerated, `type_of_stillbirth_options`) is **concatenated** into this value: `"Stillbirth-Fresh"` (`DeliveryDetailsUIController.kt:764-783`). It has no concept of its own and is not validated |
| 11 | Newborn | `delivery.babySex` | `sex` | `7f6ceddb-3a9b-4917-b783-c174b95ea7d4` (= `UuidDictionary.SEX`) | dropdown | Female, Male, Ambiguous | **Yes** | |
| 12 | Newborn | `delivery.apgar1` | `label_apgar_score_1_min` | `8f218b75-2576-45a3-b6e6-1429dede71bd` (= `APGAR_1_MIN`) | dropdown 0–10 | "0".."10" | when Live Birth | hidden and cleared unless Live Birth |
| 13 | Newborn | `delivery.apgar5` | `label_apgar_score_5_min` | `f3925225-f792-4a6e-b890-5f6fb3941c1d` | dropdown 0–10 | | when Live Birth | |
| 14 | Newborn | `delivery.resuscitation` | `label_resuscitation` | `82c4eb32-6c3a-4083-a1a9-214102bc558d` | dropdown | Yes, No (`yes_no_options_array`) | when Live Birth | |
| 15 | Newborn | `delivery.birthWeight` | `label_birth_weight` | `debdcf33-e565-466a-aca1-6d98a8441553` (= `BIRTH_WEIGHT`) | number, maxLength 5, grams | — | when Live Birth | always visible. Saved for live births and stillbirths. No range check |
| 16 | Newborn | `delivery.skinToSkin` | `label_skin_to_skin_contact` | `622e37c3-ad9b-4d69-a098-7a368b60fbb5` | dropdown Yes/No | | when Live Birth | |
| 17 | Newborn | `delivery.breastfedFirstHour` | `label_breastfeed_within_1_hour` | `ed1c72d2-87dc-498e-828b-ccc4126bf5f0` | dropdown Yes/No | | when Live Birth | |
| 18 | Newborn | `delivery.gestation` | `gestation_weeks` ("Gestation (weeks)") | `9d2d7b41-538f-11e6-9cfe-86f436325720` | dropdown | Full-term, Pre-term, IUGR, Post-term (**categorical, but the label says "weeks"**) | when Live Birth (the validator), yet always saved | |
| 19 | Newborn | `delivery.congenitalAnomaly` | `congenital_anomalies` | `9d2d84c2-538f-11e6-9cfe-86f436325720` | Yes/No ⇒ multi-select ⇒ Other text | Oro-facial clefts; Neural tube defects; CTEV/Clubfoot; Limb reduction defects; Hypospadias; Exomphalos; Omphalocele; Gastroschisis; Imperforate anus; Other (`congenital_anomalies_options`) | **Yes** (the Yes/No) | stored as hand-built pseudo-JSON with a **duplicate key** (bug D-2) |

`DeliveryDetails.modeOfDeliveryOtherOption`, `placentalOrCordAbnormalityOther`, `amtslOtherOption` and `congenitalAnomalySpecification` (`stage3/models/DeliveryDetails.kt`) are never mapped to obs. The other-text is merged into the main value instead. The mapper writes apgar, resuscitation, skin-to-skin, breastfed and congenital **only for "Live Birth"**. Weight and congenital are also written for "Stillbirth*" (`DeliveryDetailsObsMapper.kt:137-149`).

**Not in scope but related:** the "Visit complete / Birth outcome" encounter concepts (`UuidDictionary` `BIRTH_OUTCOME`, `BIRTH_WEIGHT`, `APGAR_*`, `SEX`, `BABY_STATUS`, `MOTHER_DECEASED`, `OUT_OF_TIME`, `REFER_TYPE` …, `utilities/UuidDictionary.java:113-138`) **reuse the same concepts** (`BIRTH_WEIGHT`, `APGAR_*`, `SEX`) as the delivery form, on a different encounter type.

### 2.5 Counts

| Scope | Rendered fields | Concepts | Composite sub-fields |
|---|---|---|---|
| Stage 1 | 26 (6 sections) | 26 | Oxytocin 3, IV 4, Medicine 10 |
| Stage 2 | 26 (cervix options differ) | 26 (same) | same |
| UI Stage 3 (delivery form) | 19 concept fields + 4 conditional sub-inputs (mode-other, cord text, AMTSL-other, stillbirth type) + congenital list/other | 19 | — |
| UI Stage 4 (postpartum) | 25 (12 mother + 13 newborn) | 24 distinct (mother Assessment reuses the stage-1 concept) | 2 complication multi-selects |
| Dead | Birth Outcome (Action section), Initial (commented), `B` and `A1` types never used, `D` and `F` type codes unused | | |

---

## 3. Which fields appear on which card

### 3.1 Card naming and cadence (encounter types, `database/InteleHealthDatabaseHelper.java:265-330`)

- **Stage 1:** `Stage1_Hour{1..15}_{1,2}`. A new card is created when the latest card is 30 min old (`partogram/CardGenerationEngine.java:111-127`). `_1` is the on-the-hour card and `_2` the half-hour card.
- **Stage 2:** `Stage2_Hour{1..5}_{1..4}`, every 15 min (`:128-145`).
- **Postpartum:** `Stage3_Hour1_1..4` (every 15 min), `Hour2_1..2` (every 30 min), `Hour3_1`, `Hour4_1` (every 60 min). The interval is chosen from the **latest** card name (`partogram/utils/Stage3EncounterHelper.kt:6-25`, `:27-68`, `CardGenerationEngine.java:148-162`). The first card is created at the **time the delivery form is saved** (`database/dao/EncounterDAO.java:915-940`, which sets `encounterTime = now`). It is not anchored to the actual delivery time.
- **SOS:** encounter type `LCG_SOS` (`6ce3e2eb-…`). The stage is parsed from the obs `SOS_STAGE_HOUR`, whose value looks like `"Stage1_Hour3_SOS1"`.

### 3.2 Card → query type (`activities/visitSummaryActivity/TimelineAdapter.java:349-428`)

```
LCG_SOS              → type = HOURLY, stage from "StageN_…" obs, encounterType = "SOS"   (:357-367)
name contains stage3 → stage = 3 (type stays 10 — the per-hour switch is commented out)   (:368-386)
Stage1_*_2           → HALF_HOUR ; Stage1_*_1 → HOURLY                                     (:390-392)
Stage2_*_1           → HOURLY ; Stage2_*_{2,3,4} → FIFTEEN_MIN                             (:393-401)
```

### 3.3 Field filters (`partogram/PartogramDataCaptureActivity.java`)

```java
// HOURLY  (:1016-1059)
if (encounterType == "normal")  include if onlyOneHour || halfHour || fifteenMin || eachEncounter
                                           || (checkFiveHourField(encounterName) && fiveHour)
else /* SOS */                  include if onlyOneHour || halfHour || fifteenMin || eachEncounter || fiveHour
// HALF_HOUR (:1061-1098) — stage 1 only
include if stage==1 && !fiveHour && (halfHour || eachEncounter)
// FIFTEEN_MIN (:1101-1135)
include if fifteenMin || eachEncounter;  plus fiveHour if normal && checkFiveHourField(encounterName)
// STAGE 3 (:1267-1327) — all fields, every card; Newborn section dropped unless live birth.
//          (cadence-based filter is present but commented out :1272-1310)

checkFiveHourField(name) := name ∈ {Stage1_Hour1_1, Stage1_Hour5_1, Stage1_Hour9_1, Stage1_Hour13_1, Stage2_Hour2_2}   (:1158-1167)
```

### 3.4 Resulting matrix ("4-hourly" means the `isFiveHourField` flag; the name is wrong)

| Field group | S1 `_1` (hourly) | S1 `_2` (½-h) | S1 VE cards (H1,5,9,13 `_1`) | S2 `_1` | S2 `_2..4` | S2 `Hour2_2` | SOS (any stage) | Postpartum |
|---|---|---|---|---|---|---|---|---|
| Supportive care ×4 | ✔ | – | ✔ | ✔ | – | – | ✔ | n/a |
| Baseline FHR, FHR decel., Contractions, Duration | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | n/a |
| Amniotic, Position, Caput, Moulding, Pulse, SBP, DBP, Temp, Urine protein, Urine acetone | – | – | ✔ | – | – | ✔ | ✔ | n/a |
| Cervix, Descent | – | – | ✔ (stage-1 options) | ✔ (Pushing/10) | ✔ | ✔ | ✔ | n/a |
| Oxytocin, Medicine, IV, Assessment, Plan, Supervisor Doctor | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | n/a |
| All postpartum fields | | | | | | | (an SOS in stage 3 is a separate path) | ✔ every card (Newborn only if live birth) |

Things to carry over exactly, or decide deliberately:
- The **"first card only"** fields are the 4-hourly set on `Stage1_Hour1_1` (the admission VE). No field is truly first-card-only.
- In stage 2, the vitals, urine and fetal-head findings appear **only once**, on `Stage2_Hour2_2` (about 1 h 15 min into stage 2), and on SOS cards. This is a hard-coded literal, and it should be checked clinically against WHO LCG second-stage guidance.
- **The 4-hourly anchors are absolute hour numbers, not "every 4 h since the last VE".** An SOS VE does not reset the anchor.
- The Stage 1 and Stage 2 cervix field is the **same concept** with different option sets.
- The half-hour path has an explicit `stage==1` guard. Stage 2 never produces HALF_HOUR, so the guard is redundant.

---

## 4. Save, populate and carry forward

### 4.1 Save (`saveObs`, `:420-830`)

| Branch | Applies to | Behaviour |
|---|---|---|
| MEDICINE (`:505-526`) | medicine | Yes → one obs per new medicine (`Medicine.toObs`, existing rows untouched). No → a `"No"` obs. A stale `"No"` is voided when switching No→Yes in EDIT mode. Removed medicines are voided |
| PLAN (`:527-529`) | plan | One obs per plan note. Existing notes are re-written with their uuid kept, but **the creator is reset to the current user** (`ObsDTO.toObs`, `models/dto/ObsDTO.java:199-213`) |
| ASSESSMENT (`:530-546`) | stage 1/2: note list as for plan. **Stage 4: a single text obs** (the same concept UUID with a different cardinality) | |
| OXYTOCIN / IV (`:547-602`) | | No → `"No"` obs. Yes → JSON obs, but **only if an identical JSON for the encounter does not already exist** (`isOxytocinByHWExistInDb` / `isIvFluidByHWExistInDb`). `withoutWrittenRows` (`:843-858`) stops the app from voiding the row it just updated |
| `B` multi-select (`:603-622`) | none today | upsert of the raw string |
| `I` radio (`:623-663`) | ongoing complications: store the JSON as-is when it is non-empty. Other radios: `Yes/Y → "Y"`, `No/N → "N"`, anything else as-is. Saved only when the value is non-empty |
| else (`:664-680`) | text, number, dropdown | Upsert keyed on `(encounter, concept)` via `obsDAO.getObsuuid`. If a uuid exists the row is updated **even when the value is now empty**, so a blank is not voided |

Every obs gets `comment = PartogramAlertEngine.getAlertNameUpdated(info)` in stages 1/2, or `getStage3AlertName(info)` in stage 4 (`:894-909`). **The alert colour is computed at capture time and persisted.** The print and display paths only read it back.

EDIT mode updates or inserts each obs and then voids the stale ones (`:736-752`). WRITE mode bulk-inserts (`:754-756`).

Error priority on save (`:711-733`): Oxytocin → IV → Medicine → FHR → Pulse → SBP → DBP → Temp → Duration. Pulse, BP and Temp are skipped for stage 4, which has its own validator.

### 4.2 Populate, prefill and edit (`setEditData`, `:913-1006`)

This runs only in **EDIT** and **READ** modes. **WRITE mode starts blank.** The app loads every obs of *this* encounter, then for each obs × field it matches on `conceptUUID`:

| Concept kind | Obs → UI |
|---|---|
| MEDICINE | `value` not "no" → `captured="YES"` and `convertToMedicine(obs)`, which parses the pipe string and adds it to the list. Otherwise `"NO"` and the radio is set to NO |
| IV / OXYTOCIN | `value` not "no" → `captured = JSON`, and `getMedication(...)` adds it to the list. It normalises `start/continue/stop` → `Started/…`, and maps an unknown IV type to `Other`. Otherwise NO |
| PLAN | `captured="YES"` and the obs is appended to the plans list |
| ASSESSMENT | stage 4: `captured = value`. Stage 1/2: `"YES"` plus append to the list |
| ONGOING_COMPLICATIONS_* | `captured = JSON`. The handler parses `any ongoing complication / complications / other value` (`MultiSelectDropdownHandlerForDataCapture.kt:137-181`, `OngoingComplicationMotherAndBabyHandler.kt:33-66`) |
| Stage-4 Y/N radios (`ValidateStage3Fields.isRadioSelectField`, `:338-352`) | `Y`/`YES` → radio YES and `captured="YES"`. `N`/`NO` → NO. Anything else → nothing checked |
| everything else | `captured = value`. A dropdown shows `options[values.indexOf(value)]` and shows nothing if the value is unknown (`Adapter:911-918`). Text and number fields show the raw value |

Multiple obs for one single-valued concept: the last one in DB order wins.

### 4.3 Carry forward

**There is no carry-forward of previous card values in Android.** Every card starts empty in WRITE mode. A search for prefill or previous-value logic in `partogram/` finds none. The closest things are:
1. **Prescriptions → administered.** On the Medicine, Oxytocin and IV "count view" (`AdministeredActivity` / `PrescriptionFragment`), the nurse can tap "Administer" on a doctor's prescription (concepts `MEDICINE_PRESCRIBED`, `OXYTOCIN_PRESCRIBED`, `IV_FLUID_PRESCRIBED`). That copies the prescribed values into the current card (`ui/prescription/fragment/PrescriptionFragment.kt:112-141`). The status is mapped via `infusionStatus.contains(status)`, which is case-sensitive, so `"start"` does not match `"Started"` (bug M-4).
2. The 4-hourly anchoring described in §3.

---

## 5. Display and print shaping

### 5.1 `activities/epartogramActivity/EpartogramDataTransformer.kt` (LCG, stages 1/2)

| Rule | Lines | Clinical or presentation |
|---|---|---|
| Fixed **29-row parameter index** (`UUID_TO_PARAM_IDX`): 0-3 supportive, 4-9 baby, 10-14 woman, **15 contractions and 16 duration (the comments mislabel them as Women and Labour)**, 17 cervix, 18 descent, 19 oxytocin, 20 medicine, 21 IV, 22 assessment, 23 plan, **24 `ENCOUNTER_TYPE`** (not a field), **25 urine acetone (hard-coded UUID literal)**, 26-28 prescribed medicine, oxytocin and IV | `:34-72` | presentation contract with the HTML / print renderer. **Supervisor Doctor is not mapped, so it never prints** |
| Array params `{20,22,23,26}` accumulate `[{value,initial,obsDatetime,comment}]`. JSON params `{19,21}` keep **only the last obs per column**. `{27,28}` are arrays of JSON | `:75-81`, `:676-713` | presentation, but "last wins" for Oxytocin and IV hides multiple infusions in one card |
| Stage and hour come from the encounter-type name `Stage(\d+)_Hour(\d+)`. SOS uses the `SOS_STAGE_HOUR` obs | `:121-122`, `:558-582` | **clinical/domain** (card → time slot) |
| Sub-columns are allocated **chronologically** per (stage, hour), with SOS and regular cards sharing one counter, so an SOS widens its hour. Minimums: 2 per hour in stage 1, 4 in stage 2 | `:126-127`, `:469-485`, `:611-620` | domain |
| Stage 3 encounters and the visit-complete encounter are excluded | `:156`, `:532` | domain |
| The grid is fixed at **15 h for stage 1 and 5 h for stage 2**. Data beyond that is **silently dropped** (`hourIdx >= maxHours → continue`) | `:371-372`, `:414` | domain limit, duplicated from card generation |
| The alert colour is read from `obs.comment`. It is not recomputed | `:653`, `:706-711` | uses the clinical result stored at capture |
| Initials: the first non-SOS encounter's provider per hour. Each obs records its creator's initials | `:418`, `:434-445`, `:862-926` | presentation/audit |
| History lists: assessment, plan, and medication/oxytocin/IV = administered ∪ prescribed | `:748-788` | presentation |
| Visit-complete reason priority: `OUT_OF_TIME` > `REFER_TYPE` (+`LABOUR_OTHER`) > `"Newborn"`. `motherDeceased` = YES | `:829-860` | **clinical/domain** |
| `hasStage3Data` suppresses the delivery block on the LCG | `:606-609` | domain |
| Membrane display `U` → Unknown, `I` → Intact, otherwise a date. BS date twins for Nepal | `:270-309` | presentation, region-specific |

### 5.2 `activities/epartogramActivity/print/LcgSheetRenderer.kt` (PDF)

- It has **its own row table** with English labels and **alert thresholds as text**. Examples: `Row("Baseline FHR","<110, ≥160",4)`, `Row("Temperature °F","<95.0, ≥99.5",13)`, `Row("Contractions /10min","≤2, >5",15)` (`:1661-1692`). The cervix lag-time labels are `"9"→"≥2h"`, `"8"→"≥2.5h"`, `"7"→"≥3h"`, `"6"→"≥5h"`, `"5"→"≥6h"` (`:1652-1654`). These are **clinical WHO thresholds duplicated as print text** and should come from the rules package.
- Cervix `"P"` (Pushing) is plotted at the 10 row (`:588-589`).
- Values are abbreviated as `NEGATIVE/NONE/ABSENT/NO/NIL → N`, `POSITIVE/PRESENT → P`, `YES → Y`, `TRACE → T` (`:1613-1623`). Medication cells reading `"No/N/NIL/NONE/NOT GIVEN"` are left blank (`:1625`, `:1421-1426`).
- Sheet 1 covers stage-1 hours 1–12 and sheet 2 the rest (`print/LcgSheetGeometry.kt:58-59`).

### 5.3 `stage3/postpartum/Stage3DataTransformer.kt` (postpartum report)

| Rule | Lines | Kind |
|---|---|---|
| Eight fixed columns, labelled `0 min, +15m, +30m, +45m, +1h 15m, +1h 45m, +2h 45m, +3h 45m` and matched by encounter-type UUID. **These labels do not match the card engine.** The cards are created at about 0/15/30/45/60/90/120/180 min (§3.1), not 75/105/165/225 | `:49-51`, `:58-67`, `:268-284` | clinical/display **inconsistency** |
| SOS columns are inserted chronologically between the nominal slots | `:275-282` | domain |
| BP is merged into `"sys/dia"`, always with the slash even when a half is missing | `:522-547` | presentation, with a clinical side-effect (avoids alert misreads) |
| Textarea rows (assessment and plan for mother and newborn) are arrays with provider and time. Other cells hold a single `{value, comment}`, where the comment is the alert colour | `:107`, `:114`, `:561-580` | presentation |
| Complication JSON → list. Other is replaced with the free text. `no` → `N` | `:658-689` | presentation |
| Delivery outcome: reads the `DELIVERY_OUTCOME_STAGE3` encounter, **falling back to the Visit Complete encounter**. APGAR is printed as `a1/a5`. AMTSL is accepted as CSV, a JSON array or `{MEDICATIONS_AMTSL:…}`. Congenital is accepted as text, an array or `{CONGENITAL_ANOMALY:[…],other_text}` | `:175-236`, `:616-720` | domain plus legacy-format tolerance |
| Parameter names are an English list that differs from the capture labels (`"Sucking / Feeding"` vs `"Suckling & Feeding"`, `"Complication"` vs `"Complications"`) | `:102-113` | presentation, **a third copy of the labels** |

---

## 6. Duplication map: where each concept or field is defined

| Concept / field | Places defined | Inconsistencies |
|---|---|---|
| Stage 1/2 field UUIDs | (1) `PartogramConstants.Params` enum. (2) String literals in the `setConceptUUID` calls. (3) `UuidDictionary` (`:74-107`). (4) `EpartogramDataTransformer.UUID_TO_PARAM_IDX`. (5) `ui/elcg/model/ELCGGraph.kt:10-47` (yet another section → field grouping, section title "Supportive **C**are" vs "Supportive **c**are") | Urine Acetone `968f9bc2…` is **missing from `UuidDictionary`** and hard-coded as a literal in 2 places. Supervisor Doctor `7a9cb7bc…` is hard-coded in the adapter (`:311`) and missing from `UuidDictionary` |
| Field **labels** | `PartogramConstants` literals, `Params.value`, `PartogramAlertEngine` name matching, `LcgSheetRenderer` rows, `Stage3DataTransformer` names, adapter toasts | `AlertEngine` matches **"Amniotic fluid meconium"** while the field is named "Amniotic Fluid", so **amniotic fluid never gets an R alert** (`partogram/PartogramAlertEngine.java:253`). The section check is `"Medication"` but the real section is "Medication Administration" (`:382`). The legacy `getAlertName()` matches "Temperature(C)". Print uses "Oral fluid" / "Temperature °F" / "Contractions /10min" |
| Validation ranges | `partogram/utils/ValidationConstants.kt` (used), `app/AppConstants.java:37-59` (`MAXIMUM_PULSE=240`, `MINIMUM_BP_SYS=50`, `MAXIMUM_BP_SYS=250`, `MAX_TEMPERATURE_CELSIUS=42.8`, mostly **unused but contradictory**), and comments in `ValidateStage3Fields.kt` ("Pulse 40-200", "SpO2 50-100", "Blood loss 0-5000", "Newborn temp 95.0-107.6") that **disagree with the code** (30-250, 30-100, 0-3000, 89.6-109.0) | |
| Infusion rate 5–60, oxytocin strength 1–10 | `Medication.isValidInfusion` and adapter literals (`:989`, `:1002-1011`, `:1250`) | the toast text is hard-coded |
| Complication options | live in `MultiSelectDropdownHandlerForDataCapture.kt:25-44`. A commented-out copy sits in `PartogramConstants.java:618-626` and `:809-816` | `ParamInfo` for these fields declares Yes/No → `Y`/`N`, but the stored value is JSON |
| Concept **collisions** (the same UUID used for different meanings) | `COMPANION` = `5090AAAA` = **`HEIGHT`** (`UuidDictionary.java:13`, `:74`, seeded as `'HEIGHT'` `InteleHealthDatabaseHelper.java:230`). `ASSESSMENT` = `MEDICAL_ADVICE` = postpartum `ASSESSMENT_MOTHER` (`67a050c1`). `PLAN` = `ADDITIONAL_COMMENTS` (`162169AAAA`). `MEDICINE` = `JSV_MEDICATIONS`. `BIRTH_OUTCOME` = `REQUESTED_TESTS` (`23601d71`). `MISSED_ENCOUNTER` = `SON_WIFE_DAUGHTER` | Server-side reports keyed by concept will mix them. **Keep the UUIDs for parity** (existing server data), but give each field its own `id` in the new config and never key behaviour on the concept alone |
| Temperature unit | `5088AAAA` (CIEL "Temperature (C)") stores **°F** values. The code comment says centigrade (`:264`) | Document `unit: 'degF'` explicitly. Any server conversion must know this |
| Stage-4 Assessment and stage-1/2 Assessment | the same concept with different cardinality (one text obs vs many note obs). Code branches on `mStageNumber` in 2 places (`:531`, `:967`) | |
| Yes/No codes | Postpartum radios store `Y`/`N`. Medication radios store `"No"`, or `"NO"` while in memory. Delivery form stores `Yes`/`No`. Supportive care stores `Y`/`N`/`D`. Suckling stores `Y`/`N`/`Not yet breastfed` | The new config must declare stored codes per field. A global yes/no is not enough |
| "Other" token | `AppConstants.OTHER_OPTION = "Other"` (literal, `:141`) vs `context.getString(R.string.other)` (localised, `DeliveryDetailsUIController.kt:167`, `:356`, `:594`). `handleOtherField` triggers on the literal `"Other"` | The comparison would break if `other` were translated |
| Birth type literal | `"Live Birth"` / `"Stillbirth"` in `BirthType.kt`, `DeliveryDetailsObsMapper.kt:137` (`equals`), `:146` (`contains`), `WomenDeliveryDetailsActivity.kt:272`, `PartogramDataCaptureActivity.java:1254` (`"LIVE BIRTH"` ignore-case), `res/values/arrays_ezazi.xml types_of_birth` | 5 copies. A stillbirth is stored as `"Stillbirth-Fresh"`, so any `equals("Stillbirth")` check fails |
| Encounter-type names and UUIDs | DB seeds (`InteleHealthDatabaseHelper.java:265-330`), `Stage3DataTransformer.STAGE3_HOUR_TYPE_UUIDS` (`:58-67`, duplicated because upgrades do not re-seed), `checkFiveHourField` literals, `AdmissionWriter.kt:23`, `NotificationReceiver.java:107-178`, `PatientDetailActivity.java:773` | |

---

## 7. Storage approach for the shared package

### 7.1 Options

| Criterion | A. TS `as const` modules | B. JSON files + zod | C. Hybrid (TS-authored pure data + zod schema + generated JSON / JSON-Schema) |
|---|---|---|---|
| Web + mobile sharing (Metro + Vite) | ✔ plain TS, no loader quirks | ✔, but JSON imports widen literal types (TS cannot apply `as const` to an imported `.json`), so `FieldId` unions need codegen | ✔ |
| Type safety (field ids, option values, condition references) | ✔✔ literal unions, and `satisfies` catches typos at compile time | ✗ only at runtime, unless types are generated | ✔✔ |
| i18n (keys, not strings) | ✔ keys are typed against the locale JSON (`keyof typeof en`) | ✔ keys are strings, checked in tests | ✔ (keys typed, plus a CI test that every key exists in en/hi/ne) |
| Concept UUIDs identical across white-label builds | ✔ one `concepts.ts` | ✔ | ✔. Client differences (Nepal BS calendar, units) live in a small `clientOverrides` layer, not forks |
| Versioning | semver of the package | can version a file separately | `CONFIG_VERSION` constant plus a semver package. The JSON snapshot carries `schemaVersion` |
| Testability | ✔ unit tests import directly | ✔ | ✔ plus snapshot parity tests against the Android tables in §2–3 |
| Tree-shaking | ✔ per-stage modules | ✗ JSON is imported whole | ✔ |
| Remote updates without a release | ✗ | ✔ (validate with zod and fall back to the bundled copy) | ✔ (the same zod schema validates a remote overlay. The bundled TS stays the fallback and the default) |
| Server / Angular / backend consumers | needs a TS toolchain | ✔ | ✔ the generated `partogram-fields.json` plus `zod-to-json-schema` |
| Risk of encoding logic in data | low | low | low, as long as the config is **pure data** (no functions) and rules are declarative conditions evaluated by tested functions |

### 7.2 Recommendation: C (TS-first hybrid)

1. **Author in TypeScript as pure data:** `export const STAGE1_FIELDS = [...] as const satisfies readonly FieldDef[]`. This gives literal ids, option-value unions and IDE completion in both apps, and nothing has to be generated for day-to-day work.
2. **Treat the zod schema as the contract.** `FieldDefSchema` lives in the package and is used to:
   - validate the bundled config in unit tests;
   - check cross-references in CI: condition targets exist, option values are unique, concept UUIDs are unique per stage except for the documented collisions, and every `labelKey` exists in every locale file;
   - validate any remote override at runtime.
3. **Emit build artefacts:** `dist/partogram-fields.json` and `dist/partogram-fields.schema.json` for non-TS consumers and for reviewing clinical changes.
4. **Keep concepts in one place.** `concepts.ts` holds every UUID once. Fields reference it as `concept: CONCEPT.BASELINE_FHR`, so a literal never appears twice. The collisions in §6 are documented there.
5. **Labels are keys only.** For example `labelKey: 'partogram.field.baselineFhr.label'` and `option.labelKey: 'partogram.option.fhrDeceleration.late'`. **Stored values stay the Android codes** (`Y/N/D`, `M+++`, `Negative`, `Not yet breastfed`, `Stillbirth-Fresh` and so on), because the server data and the web partogram depend on them. Add an optional `printCode` (the abbreviation) so the print layer stops hard-coding `SHORT_VALUES`.
6. **Model scheduling declaratively.** Replace Android's 5 booleans with a per-stage `schedule`, and add a pure function `fieldsForCard({stage, cardName, isSos, birthType})` in the rules package. Test it against the §3.4 matrix.
7. **Treat remote updates as opt-in only.** Clinical changes should ship as a versioned package release. If remote overlays are added later, they may only *narrow* the config (hide fields, change ranges) and must pass zod validation. Record `configVersion` against each saved card (for example in the encounter or visit attribute) so data can be audited.

### 7.3 Proposed schema (TypeScript)

```ts
// concepts.ts — single source of every OpenMRS concept UUID (identical for eZAZI India / eLCG Nepal)
export const CONCEPT = {
  COMPANION: '5090AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',   // NB: collides with HEIGHT (legacy)
  BASELINE_FHR: '9d315400-538f-11e6-9cfe-86f436325720',
  CERVIX: '9d316ab5-538f-11e6-9cfe-86f436325720',
  ONGOING_COMPLICATIONS_MOTHER: 'caa174fc-5889-443e-b53d-701fb2e85c23',
  // …
} as const;
export type ConceptKey = keyof typeof CONCEPT;

// schema.ts
export type StageKey = 'stage1' | 'stage2' | 'delivery' | 'postpartum';
/** Card kinds derived from encounter-type names (see fieldsForCard). */
export type CardKind =
  | 's1Hourly'      // Stage1_HourN_1
  | 's1HalfHourly'  // Stage1_HourN_2
  | 's2Hourly'      // Stage2_HourN_1
  | 's2Quarter'     // Stage2_HourN_{2,3,4}
  | 'sos'           // LCG_SOS (any stage)
  | 'postpartum';   // Stage3_HourN_M

export interface Schedule {
  /** Card kinds on which the field always appears. */
  cards: readonly CardKind[];
  /** Extra specific encounter names on which the field also appears (Android "fiveHour" anchors). */
  anchorCards?: readonly string[];      // e.g. ['Stage1_Hour1_1','Stage1_Hour5_1',…]
}

export interface OptionDef {
  value: string;          // persisted obs value — MUST equal Android's stored code
  labelKey: string;       // i18n key
  printCode?: string;     // short form for LCG grid
}

export type InputSpec =
  | { kind: 'integer'; maxDigits: number; min?: number; max?: number }
  | { kind: 'decimal'; intDigits: number; fractionDigits: number; min?: number; max?: number }
  | { kind: 'text'; maxLength?: number; multiline?: boolean; transform?: 'capitalizeFirst' }
  | { kind: 'select'; widget: 'dropdown' | 'radio'; options: readonly OptionDef[] }
  | { kind: 'multiSelect'; options: readonly OptionDef[]; otherValue?: string; noneValue?: string }
  | { kind: 'date'; storeFormat: 'dd/MM/yyyy'; regionalCalendar?: boolean }
  | { kind: 'time'; storeFormat: 'HH:mm' }
  | { kind: 'infusion'; variant: 'oxytocin' | 'ivFluid' }        // composite, JSON-encoded
  | { kind: 'medicineList' }                                      // one pipe-encoded obs per item
  | { kind: 'noteList' }                                          // one free-text obs per note
  | { kind: 'yesNoThenMultiSelect'; yesNo: readonly [OptionDef, OptionDef];
      options: readonly OptionDef[]; otherValue: string };       // JSON-encoded

export type Condition =
  | { field: string; op: 'eq' | 'neq'; value: string }
  | { field: string; op: 'in'; values: readonly string[] }
  | { field: string; op: 'includes'; value: string }      // multi-select contains
  | { field: string; op: 'filled' }
  | { context: 'birthOutcome'; op: 'eq'; value: 'live' | 'still' }
  | { all: readonly Condition[] }
  | { any: readonly Condition[] };

export type Encoding =
  | 'raw'                // value as entered / option.value
  | 'yesNoYN'            // Y | N
  | 'infusionJson'       // {"strength","infusionRate","infusionStatus","type","otherType"} | "No"
  | 'medicinePipe'       // Form | Name | … ; or "No"
  | 'complicationJson'   // {"any ongoing complication","complications","other value"}
  | 'mainWithOtherText'; // "Main - free text" (delivery form)

export interface Validation {
  range?: { min: number; max: number; messageKey: string };
  lessThanField?: { field: string; messageKey: string };   // diastolic < systolic
  requiresField?: { field: string; messageKey: string };   // diastolic needs systolic
  afterField?: { field: string; messageKey: string };      // placenta time > delivery time
  notFuture?: boolean;
}

export interface FieldDef {
  id: string;                         // stable, never shown
  stage: StageKey;
  sectionId: string;                  // 'supportiveCare' | 'baby' | 'woman' | 'labourProgress' | …
  order: number;
  concept: string;                    // from CONCEPT
  labelKey: string;
  unit?: 'bpm' | 'mmHg' | 'degF' | 'cm' | 'sec' | 'perMin' | 'percent' | 'ml' | 'g';
  input: InputSpec;
  encoding: Encoding;
  schedule?: Schedule;                // stage1/2/postpartum only
  required?: boolean | Condition;     // false by default
  visibleWhen?: Condition;
  defaultValue?: string;              // e.g. 'No' for medication radios (Android parity)
  validation?: Validation;
  /** Index in the LCG/print grid; keeps print contract in the package. */
  print?: { lcgRow?: number; alertLegend?: string; postpartumRow?: number };
  /** Android source reference for parity audits. */
  androidRef?: string;
}
```

### 7.4 Examples converted from Android

```ts
export const baselineFhr = {
  id: 'baselineFhr', stage: 'stage1', sectionId: 'baby', order: 1,
  concept: CONCEPT.BASELINE_FHR,
  labelKey: 'partogram.field.baselineFhr.label',
  unit: 'bpm',
  input: { kind: 'integer', maxDigits: 3, min: 90, max: 220 },
  encoding: 'raw',
  schedule: { cards: ['s1Hourly', 's1HalfHourly', 'sos'] },
  validation: { range: { min: 90, max: 220, messageKey: 'partogram.error.baselineFhrRange' } },
  print: { lcgRow: 4, alertLegend: '<110, ≥160' },
  androidRef: 'PartogramConstants.java:171-178',
} as const satisfies FieldDef;

// Same concept, two stage-specific definitions (Android branches inside one builder)
export const cervixStage1 = {
  id: 'cervix', stage: 'stage1', sectionId: 'labourProgress', order: 3,
  concept: CONCEPT.CERVIX, labelKey: 'partogram.field.cervix.label', unit: 'cm',
  input: { kind: 'select', widget: 'dropdown', options: (['10','9','8','7','6','5'] as const)
            .map(v => ({ value: v, labelKey: `partogram.option.cervix.${v}` })) },
  encoding: 'raw',
  schedule: { cards: ['sos'],
              anchorCards: ['Stage1_Hour1_1','Stage1_Hour5_1','Stage1_Hour9_1','Stage1_Hour13_1'] },
  print: { lcgRow: 17 },
  androidRef: 'PartogramConstants.java:314-329 (else-branch)',
} as const satisfies FieldDef;
// stage2 variant: options [{value:'P', labelKey:'…pushing'}, {value:'10', …}],
// schedule: { cards: ['s2Hourly','s2Quarter','sos'] }

export const ppMotherOngoingComplications = {
  id: 'pp.mother.ongoingComplications', stage: 'postpartum', sectionId: 'womanMonitoring', order: 10,
  concept: CONCEPT.ONGOING_COMPLICATIONS_MOTHER,
  labelKey: 'postpartum.field.ongoingComplications.label',
  input: {
    kind: 'yesNoThenMultiSelect',
    yesNo: [{ value: 'yes', labelKey: 'common.yes' }, { value: 'no', labelKey: 'common.no' }],
    options: [
      { value: 'Vaginal bleeding (≥300 ml)', labelKey: 'postpartum.complication.vaginalBleeding' },
      { value: 'Fever (Temp ≥99.5 °F)',     labelKey: 'postpartum.complication.fever' },
      { value: 'High blood pressure',       labelKey: 'postpartum.complication.highBp' },
      { value: 'Moderate pallor',           labelKey: 'postpartum.complication.moderatePallor' },
      { value: 'Severe pallor',             labelKey: 'postpartum.complication.severePallor' },
      { value: 'Other',                     labelKey: 'common.other' },
    ],
    otherValue: 'Other',
  },
  encoding: 'complicationJson',
  schedule: { cards: ['postpartum', 'sos'] },
  // Android: Yes ⇒ ≥1 complication; Other ⇒ free text (ValidateStage3Fields.kt:354-384)
  androidRef: 'PartogramConstants.java:611-632; MultiSelectDropdownHandlerForDataCapture.kt:25-44',
} as const satisfies FieldDef;

// Delivery-form conditional example
export const perinealTearDegree = {
  id: 'delivery.perinealTearDegree', stage: 'delivery', sectionId: 'womanDelivery', order: 5,
  concept: '239be4e8-2616-46f5-a20d-2b87bb319675',
  labelKey: 'delivery.field.perinealTearDegree.label',
  input: { kind: 'select', widget: 'dropdown', options: [
    { value: 'First Degree',  labelKey: 'delivery.option.tear.first' },
    { value: 'Second Degree', labelKey: 'delivery.option.tear.second' },
    { value: 'Third Degree',  labelKey: 'delivery.option.tear.third' },
    { value: 'Fourth Degree', labelKey: 'delivery.option.tear.fourth' } ] },
  encoding: 'raw',
  visibleWhen: { field: 'delivery.perinealTear', op: 'eq', value: 'Yes' },
  required:    { field: 'delivery.perinealTear', op: 'eq', value: 'Yes' },
} as const satisfies FieldDef;
```

---

## 8. Bugs, inconsistencies, hard-coded literals, dead code and enhancements

Severity: **H** = clinical or data-integrity impact, **M** = a functional or UX bug, **L** = hygiene.

### Capture and validation
- **B-1 (M)** Range-hint toasts match on `paramName` only (`partogram/adapter/PartogramQueryListingAdapter.java:376-402`). Woman and Newborn share the names `"Temperature (°F)"` and `"Respiratory Rate (per min)"`, so the **newborn fields show the mother's range** (RR 10–80 instead of 10–98). The toast also fires on the first keystroke whatever the value. It is a hint, not a check.
- **B-2 (M)** `ValidatePartogramFields.isValidParameter` / `isValidSystolicBP` call `Double.parseDouble` / `Integer.parseInt` without catching exceptions. A lone `"."` in Temperature or other non-numeric input can crash the save (`partogram/model/ValidatePartogramFields.java:240`, `:262`).
- **B-3 (H)** `PartogramAlertEngine.getAlertNameUpdated` checks `"Amniotic fluid meconium"`, but the field label is `"Amniotic Fluid"`. **M+++ and B are never flagged red** (`partogram/PartogramAlertEngine.java:253`). This is the root problem with keying on display names. Verified against the source.
- **B-4 (M)** `ParamInfo.isValidBaselineFHR` is nonsense: it checks the Oxytocin concept inside the FHR branch, so it always returns true (`partogram/model/ParamInfo.java:354-366`). It is unused.
- **B-5 (M)** `ParamInfo.getDeletedPlans()` appends **all** plans to `deletedPlans` on every call, so the list grows on repeated calls (`:571-578`). `getVoidedPlansUuid` would then void live plans. It is currently unused by save.
- **B-6 (L)** The copy constructor drops the schedule flags, `status` and `radioOptions` (`:620-642`).
- **B-7 (M)** The EDIT-mode upsert writes an **empty value over an existing obs** instead of voiding it (`PartogramDataCaptureActivity.java:664-679`). Plans and assessments get their **creator rewritten** to the editor (`models/dto/ObsDTO.java:199-213`).
- **B-8 (M)** Oxytocin and IV dedupe on an identical-JSON-exists check (`isOxytocinByHWExistInDb`). Re-administering exactly the same infusion in one card is silently skipped. Printing keeps only the last Oxytocin or IV obs per column (`EpartogramDataTransformer.kt:701-705`).
- **B-9 (L)** Every save writes 3 explicit `"No"` obs (Oxytocin, IV, Medicine) because of `defaultNo`. This adds noise and gives "No" for cards where nobody asked. Decide for RN whether to keep it (parity with web reports) or treat "untouched" as absent.
- **B-10 (L)** `Medicine.dbFormatToMedicineObject` indexes `params[6]` unguarded. An old-format or malformed string throws `ArrayIndexOutOfBounds` (`partogram/model/Medicine.java:200-223`). A `|` inside any field also corrupts the format.
- **B-11 (L)** `getSectionParamInfoMasterMap` is rebuilt about 130 times per screen and creates a `SessionManager` each time. The stage-1/2 map is built and discarded for stage 4.

### Delivery form
- **D-1 (H)** Stored values are display strings from resource arrays (`parent.getItemAtPosition(...)`, for example `DeliveryDetailsUIController.kt:78`, `:92`, `:107`). `mode_of_delivery_array` references translatable `@string`s. **If those strings are localised, the stored data becomes localised.** The comparisons against `"Live Birth"`, `"Other"` and `R.string.other` would also diverge.
- **D-2 (H)** Congenital anomaly is stored as hand-built pseudo-JSON with a **duplicate key** and no escaping: `{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["…"], "other_text": "…" }` (`WomenDeliveryDetailsActivity.kt:429-468`). Strict parsers keep the last key. Free text containing `"` breaks the JSON.
- **D-3 (M)** The placenta-time check is `isTimeAfterOrEqual`, but it uses strict `after`, and it compares `HH:mm` only, so a delivery at 23:50 with the placenta at 00:05 is rejected (`:574-587`).
- **D-4 (M)** The stillbirth subtype is concatenated into Birth Type (`"Stillbirth-Fresh"`) and **has no validation**. Consumers use `equals("Stillbirth")` (`BirthType.from`) in some places and `contains` in others (`DeliveryDetailsObsMapper.kt:146`).
- **D-5 (M)** "Gestation (weeks)" is a categorical dropdown (Full-term, Pre-term, IUGR, Post-term). It is required only for live birth but always saved.
- **D-6 (M)** The delivery form is **write-once**. There is no edit or prefill path. Postpartum cards start from the save time, not the delivery time.
- **D-7 (L)** `DeliveryDetailsObsMapper` contains `this.comment = comment`, a self-assignment that does nothing (`DeliveryDetailsObsMapper.kt:28`). `stage3/db/DeliveryDetailsRepository.kt` is a single line with no newlines (the file listing shows 0 lines).
- **D-8 (L)** Birth weight has no range validation (number, maxLength 5).

### Configuration and duplication
- **C-1 (H)** Concept collisions: Companion = HEIGHT, Assessment = Medical Advice = Mother Assessment, Plan = Additional Comments, Birth Outcome = Requested Tests (§6). Keep the UUIDs, but never key on the concept alone. Ask the backend team before reusing them in new reports.
- **C-2 (H)** Temperature (°F) is saved under CIEL 5088 ("Temperature (C)").
- **C-3 (M)** The postpartum print column labels (+1h 15m, +1h 45m, +2h 45m, +3h 45m) do not match card creation (about +60, +90, +120, +180 min) (`Stage3DataTransformer.kt:49-51` vs `Stage3EncounterHelper.kt:19-24`).
- **C-4 (M)** Five sets of labels: capture literals, `Params.value`, alert-engine strings, LCG print rows and Stage-3 print names. Validation ranges live in 3 places with contradictory comments (§6). Alert thresholds appear as print legend text.
- **C-5 (M)** Hard-coded English user text: dropdown title `"Select for " + name` (`Adapter:935`), `"Please choose the any one option"` (`:797`), `"Infusion Rate must be in range of 5 to 60"` (`:1020`), `"Strength must be in range of 1 to 10"` (`:1256`), the diastolic toasts (`:887`, `:896`), `"Select " + …` (`:969`, `:1229`), `"Data uploaded successfully!"` (`PartogramDataCaptureActivity.java:1220`), and the action-bar titles `"Edit : History Collection"` (`:143`).
- **C-6 (M)** Hard-coded literals for schedule logic: `checkFiveHourField` encounter names (`:1158-1167`), `"normal"` encounter type (`:1025`), `Stage3_Hour1_1` (`WomenDeliveryDetailsActivity.kt:93`), the 15 h and 5 h grid limits (`EpartogramDataTransformer.kt:371-372`), and the Stage-3 encounter-type UUIDs (`Stage3DataTransformer.kt:58-67`).
- **C-7 (L)** Resource array hygiene: `medicine_frequencies` has "Single Dose, Stat Dose" twice. `medicine_strength` has "100 mg" twice, "500  mg/mL" with a double space, and "500 mg/100 mL mg/mL". `medicine_form` has the typos "Suppositorie" and "Patche". `dose_units` has commented-out items (`res/values/arrays_ezazi.xml`).
- **C-8 (L)** `ValidateStage3Fields` comments state ranges that differ from the code. `AppConstants` keeps unused, contradictory vital ranges (`MAXIMUM_PULSE=240`, `MAX_TEMPERATURE_CELSIUS=42.8`).

### Dead code
- `"Action"/"Birth Outcome"` field, the `"Initials"` section, the `"Initial"` save-skip.
- Type codes `B` (rendering is commented out), `A1`, `D`, `F`.
- `ParamInfo.currentStage`, `radioOptions`, `isValidBaselineFHR`, `getVoidedPlansUuid`/`getDeletedPlans`.
- `PartogramDataCaptureActivity.addGeneralRadioValuesOrNormalObs` (`:1340-1377`, never called) and `PartogramAlertEngine.getAlertName` (legacy).
- `RadioWithConditionalMultiSelectHandler` (an empty class), the oxytocin `LengthFilter(200)` text branch (`Adapter:319-321`), and the Stage-3 cadence filter (commented out, `:1272-1310`).
- `DeliveryDetails.*Other*` model fields.

### Suggested enhancements for the RN/web rewrite (keeping Android data compatibility)
1. Key everything by stable `field.id`, never by display label or section name. Keep `concept` as data.
2. One `fieldsForCard()` function plus a declarative `schedule`, unit-tested against the §3.4 matrix. Surface "VE due" from the anchors.
3. Store option **codes** for the delivery form and complications too, at least in new code, with a read-side mapper that accepts the legacy English strings. If the backend cannot change, keep writing the legacy strings but generate them from the config (`option.value`), not from the localised label.
4. Emit valid JSON (use `JSON.stringify`) for congenital anomaly and complications. Keep a tolerant reader for the legacy duplicate-key format.
5. Range validation must be numeric-safe and come from the config. Field-specific messages use i18n keys with parameters.
6. Move the print legend, alert thresholds and cervix lag times into the rules package, so capture, alerts and print share one source.
7. Optional carry-forward is a product decision. Android does none. If it is wanted, for example showing the last Oxytocin infusion as "Continued", make it an explicit per-field `carryForward` flag. Do not make it implicit.
8. Fix the postpartum timing anchor (delivery time vs form-save time) and the column labels together with the cards/alerts owners.
