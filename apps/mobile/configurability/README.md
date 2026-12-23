# eZazi published config

The response the app expects from `GET /api/config/getPublishedConfig` covers every screen and field in the *eZazi_Configurability_Matrix* sheet. It is defined once as zod in `packages/schemas` (ADR-0002); two documents follow it:

- `packages/schemas/examples/publishedConfig.example.json` is a full server response with English labels. It's the reference for whoever builds the admin panel or the endpoint, with `publishedConfig.schema.json` (JSON Schema) next to it.
- `apps/mobile/src/core/config/published/runtime/default.json` is the app's fallback: `configVersion: 0`, no labels (the translation files are the default), none of the clinical numbers `@ezazi/clinical-rules` owns (ADR-0004), stored in validated form (ADR-0005).

The values are the **default profile**, which is today's Android behaviour. A country profile (Nepal, Bangladesh, ...) is the same document with different values.

The design follows the Intelehealth FHW app (`development_master`): one published document, cached on the device, read by screens through a store. It adds the fixes that the FHW review called for. See [How the app applies it](#how-the-app-applies-it).

How the mobile app will build this (decisions, architecture, steps) is in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Top-level shape

| Key | What it holds | Sheet |
|---|---|---|
| `schemaVersion` | Shape version. The app rejects a document whose `schemaVersion` it does not read (today: 1). | none |
| `configVersion` | Content version: a whole number of 1 or more, raised on every publish, never reset and never a timestamp. (Stamping it on every encounter is parked.) | Config Key, rule 3 |
| `profile` | Which client this is (`id`, `clientName`, `countryCode`, `updatedAt`). | Config Key, country profiles |
| `locale` | Languages, calendar, time format. `null` means "use the build default". | Config Key T1 |
| `branding` | App name, logos, theme, print header and footer. `null` means "use the build default". | Splash |
| `auth` | Password policy and Forgot Password channels, shared by Setup and Login. | Setup, Login |
| `features` | Whole-module switches (Stage 4, chat, video call, LCG, postpartum report). Stage 3 has none: it is always on. | Additional, Config Key T6 |
| `screens.<screen>` | Field config per screen, in display order. Large screens are split into `sections`. | One per screen sheet |
| `crossFieldRules` | Deprecated and optional: read and ignored. Each rule now sits on its field (`validation`) or screen (`visitDetails.parityVsAge`). | Cross-field Rules |
| `masterData` | Lists that fields point to (`medicines` today). | Stage 1 & 2, Medicine |

### One screen per stage

The sheet groups stages into two tabs, *Stage 1 & 2* and *Stage 3 & 4*. The document gives each stage its own screen, so any stage can be configured on its own:

| Screen | What it is | Fields from sheet tab |
|---|---|---|
| `stage1` | Stage 1 monitoring cards | Stage 1 & 2 |
| `stage1End` | End Stage 1 dialog | Stage 1 & 2 - End stage (End first stage rows) |
| `stage2` | Stage 2 monitoring cards | Stage 1 & 2 |
| `stage2End` | End Stage 2 dialog | Stage 1 & 2 - End stage (End second stage rows) |
| `stage3` | The one-time delivery form: delivery details, placenta and membranes, newborn details | Stage 3 & 4, sections 1–3 |
| `stage4` | Postpartum monitoring cards: woman monitoring, newborn monitoring | Stage 3 & 4, observation sections |
| `stage4End` | End of postpartum: mother and newborn status | Stage 3 & 4 - End stage |

`stage1` and `stage2` start as identical lists, because Android records the same fields in both stages; only how often they are asked differs. Stage 3 has no end screen: saving the delivery form starts Stage 4. Android's code names the Stage 4 cards `Stage3_*`, but users see them as Stage 4.

### Stage 3 is always on; Stage 4 can be switched off

Stage 3 (the delivery form) has **no switch**: it is where the birth itself is recorded (date, mode, newborn outcome), so it is always on. Only its fields are configurable, within the clinical locks (no field or section of it may be hidden while the interim lock holds). A `stage3` switch sent by the server is logged as unknown and ignored. (Decided 2026-12-01 by the module owner; the sheet's Stage 3 switch is noted in `SHEET_OWNER_QUESTIONS.md`.)

`features.stage4.isEnabled` switches the postpartum stage. Stage 4 is not built in the app yet; the switch takes effect when it is:

| `stage4` | Result |
|---|---|
| on | Today's Android flow: saving the delivery form starts Stage 4. |
| off | The delivery form is recorded and the visit ends there. The End Stage 4 dialog and the postpartum report are not used. |

## The field object

Every field has the same shape. Only `key`, `isEnabled` and `isMandatory` are always present; `label` is optional (the app's translation is the default) and `isEditable` defaults to true.

| Property | Meaning |
|---|---|
| `key` | Stable id. Stage 1 and Stage 2 keys equal `FIELD_ID` in `@ezazi/clinical-rules`. |
| `label` | Label per language code, e.g. `{ "en": "Pulse", "ne": "नाडी" }`. Falls back to the app's own string when a language is missing. |
| `isEnabled` | Show or hide the field. Hidden fields are skipped by validation. On Setup, Registration and Visit Details only the fields in `HIDEABLE_FIELDS` (`@ezazi/schemas`) may be hidden: Middle Name, Address Line 2, Postal code, Hospital ID, Bed number (the matrix rows marked "Yes - toggle" or "Visibility"). The admin panel greys out the toggle for every other field; if a document hides one anyway, the app keeps it shown and logs it. Setup Location can never be hidden or made optional: the device's setup key and every sync depend on it. Registration sections can't be hidden. Clinical screens have their own locks. |
| `isMandatory` | Required on save, only while the field is shown: a hidden field is never mandatory. For conditional fields (e.g. *Other*, rupture date) it applies only while the field is shown. |
| `isEditable` | Whether a saved value can be changed (Registration first: after the mother is registered). Absent: editable, as Android. |
| `validation` | Entry rules: `min` / `max` / `unit` / `decimals` for numbers; `inputType` / `allowedSymbols` / `minLength` / `maxLength` / `pattern` for text; `minDate` / `maxDate` / `minTime` / `maxTime` / `interval` for dates and times; `belowMinAge` and `callingCode` where the field has one. For numbers, `min` / `max` must be sent with `unit` and `decimals`, and both must equal the field's own (e.g. `degF`, 1 decimal); the app never converts units, and a range in another unit or without one is not used. |
| `alert` | Alert band, separate from the entry range (Config Key, rule 2). It uses `below`, `atOrBelow`, `above` and `atOrAbove`, which are the same comparisons as `AlertThreshold` in clinical-rules. |
| `options` | Allowed values: `value` (what is stored), `label`, `isEnabled`, and `isAlert` when Android raises an alert for it. Options are never deleted, only disabled. |
| `inputs` | Sub-inputs of a composite field (oxytocin strength and rate, IV fluid type and rate, medicine dose). |
| `multiSelect`, `source`, `derivation`, `appliesTo`, `defaultValue` | Field-specific extras. `source` is `freeText` or `masterData`; `derivation` says how the app calculates the field (`method`, `allowManualOverride`); `appliesTo` limits a newborn field to a type of birth. |
<!-- 2026-12-23: Setup Location removed from the hideable list and locked mandatory (no-sync loop when hidden or optional). Old row: | `isEnabled` | Show or hide the field. Hidden fields are skipped by validation. On Setup, Registration and Visit Details only the fields in `HIDEABLE_FIELDS` (`@ezazi/schemas`) may be hidden: Setup Location, Middle Name, Address Line 2, Postal code, Hospital ID, Bed number (the matrix rows marked "Yes - toggle" or "Visibility"). The admin panel greys out the toggle for every other field; if a document hides one anyway, the app keeps it shown and logs it. Registration sections can't be hidden. Clinical screens have their own locks. | -->

Array order is display order, so reordering a field means moving it in the array.

`inputType` is what a text field accepts: `Text` (any character), `Number` (digits only) or `Alphanumeric` (letters and digits, A-Z and 0-9). `allowedSymbols` adds extra characters to `Number` and `Alphanumeric`. A fixed rule of the app (letters only in a name) stays in the app, not in the document.

A date or time limit is `{ value, unit }` (`value` -10 with `unit` `days` is ten days ago; 0 is now) or `{ field, value?, unit? }` (relative to another field, e.g. the ruptured membranes date is not earlier than `visitDetails.edd` minus 4 weeks). `interval` is the time from another field in minutes (`maxMinutes` blocks, `warnAfterMinutes` warns). A limit may only point at a field the app has (`unknownDateField` rejects the document). The app hands the limits to a screen on `FieldView.limits` and the screen applies them.

`pattern` is an optional regex, checked after `inputType` and the lengths. It is present (as `null`) only on the fields where the sheet asks for "regex" or a "format mask": first and last name, mobile numbers, village, postal code, Hospital ID and Bed number. For example, Bangladesh mobiles would use `"^01[3-9]\\d{8}$"`. The app ignores a pattern that does not compile, and logs it. The sheet's "named parameters, never free-form formulas" rule is about cross-field rules, not single-field patterns.

`branding` values are all `null` in the default profile. When a profile sets them, the shapes are:
- `logos[]`: `{ "slot": "primary" | "partner" | "ministry" | "donor", "url": "...", "placement": ["splash", "login", "header", "print"] }`
- `theme`: `{ "primary": "#…", "primaryDark": "#…", "secondary": "#…", "fontFamily": "...", "colorScheme": "light" | "dark" | "system" }`
- `print`: `{ "paperSize": "A4" | "Letter", "header": "...", "footer": "..." }`, used for the LCG and the postpartum report.

## How the app applies it

Kept from the FHW app:
- One call, cached locally, and read by screens only through the config store, never the network.
- `isEnabled` / `isMandatory` / `isEditable` per field key, and on/off switches per feature.
- Sync at start, after login and back in the foreground after 2 h (after every data sync once the sync engine exists); work offline from the last good copy.

Changed, because the FHW version has these bugs:

1. **The default profile ships inside the app.** A fresh install works offline; the server may send the whole document or only what it changes.
2. **The whole document is validated before it is used.** Parse it with a schema (zod). A fault in one field puts back only that field and logs it (ADR-0010); a document-level fault (envelope, version, profile) keeps the previous copy and logs the error. Never wipe the old copy first.
3. **Missing means default, not off and not crash.** Each key the app knows has a default in the bundled profile, and keys the app does not know are ignored.
4. **Replace in one step, only when `configVersion` goes up.** Built in `src/core/config/published/runtime/configStore.ts`.
5. **Product guardrails live in the app, not in the document.** A configured range outside the app's outer bounds is clamped and logged, and server clinical numbers apply only after clinical sign-off (ADR-0004). No field or section of a clinical screen may be hidden, nor an option disabled (interim, until the core fields are named): a document that does it is rejected whole.
6. **One lookup for screens.** Screens call `useField('stage1.pulse')` and `useFeature('chat')`, instead of string compares scattered across screens.
7. **Records keep their values:** a card's alert codes are saved with it; Visit Risk is recomputed on each save from the saved codes. (Stamping `configVersion` on every encounter is parked.)
8. **Rules enforced in the data layer as well as on screen** (planned with the screen wiring, not built yet), so no save path can skip a mandatory field or a hard-block rule.

## Coverage: sheet row → JSON path

| Sheet | Rows | Where |
|---|---|---|
| Splash | Brand Logo, Brand Theme | `branding` |
| Setup | Location | `screens.setup.fields[location]` |
| Setup, Login | Password, Forgot Password | `auth.passwordPolicy`, `auth.forgotPassword` |
| Registration | First / Middle / Last Name, DOB, Age, Mobile & Alternate Mobile | `screens.registration.sections[personal]` |
| Registration | Country, Province | `screens.registration.sections[address].addressHierarchy.levels` |
| Registration | Village/Town/City, Address Line 1 & 2, Postal code | `screens.registration.sections[address].fields` |
| Visit Details | Admission date/time, Total Birth, Total Abortion, LMP, EDD, Active labour date/time, Ruptured M date/time, Risk Factors, Hospital/Maternity, Hospital ID, Bed number | `screens.visitDetails.fields` |
| Visit Details | Primary / Secondary Doctor, Care team (0 to 6 slots: label, eligible role, mandatory, order; routing is Phase 2) | `screens.visitDetails.careTeam` |
| Visit Details | Parity vs age (on/off and two numbers, soft warning) | `screens.visitDetails.parityVsAge` |
| Stage 1 & 2 | All 28 rows, except Cervix Plot and Descent Plot | `screens.stage1.fields` and `screens.stage2.fields` |
| Stage 1 & 2 End | End first stage, Mother death reason (length only) | `screens.stage1End.fields` |
| Stage 1 & 2 End | End second stage, Mother death reason (length only), Other reason | `screens.stage2End.fields` |
| Stage 3 & 4 | Delivery details, Placenta & membranes, Newborn details (live and still birth) | `screens.stage3.sections[...]` |
| Stage 3 & 4 | Woman monitoring, Newborn monitoring | `screens.stage4.sections[...]` |
| Stage 3 & 4 End | Mother status, Newborn status | `screens.stage4End.fields` |
| Additional | Chat, Video call, View LCG, View Postpartum report | `features` |
| Cross-field Rules | Parity vs age; date and time orders and windows | `visitDetails.parityVsAge`, and `validation` on each date field (`minDate`, `maxDate`, `interval`) |

APGAR at 1 and 5 minutes is in the document (`stage3.newbornDetails.apgar1` and `apgar5`, options 0 to 10, live birth only; ADR-0007 addendum). The Stage 3 locks are in [ADR-0009](../docs/adr/0009-stage3-delivery-form-config.md).

The still-birth rows repeat the live-birth fields (sex, weight, gestation, anomalies). They are the same field keys; `typeOfBirth` decides which appear, and `appliesTo` marks the fields only one type uses.

**Not in the document on purpose** (sheet says *No*, tier T7): Username, Cervix Plot, Descent Plot, OpenMRS concept ids, and the LCG section structure. These stay fixed in the app.

**Added beyond the sheet**, because Android's admission form needs them to save: `gravida`, `labourOnset`, `ruptureMembraneStatus`, `riskFactorsOther`, `hospitalMaternityOther`. Asking for them to be added to the sheet is parked in [SHEET_OWNER_QUESTIONS.md](SHEET_OWNER_QUESTIONS.md).

## Defaults that differ from the sheet's recommendation

The default profile copies Android exactly, except for the text rules of the form screens (Setup, Registration, Visit Details), which carry the fixed rules the screens use, and per-country values taken from the client profile. The default is only a safety net: a rule the server sends replaces it (see CONFIG_CONVENTIONS.md §1 and §2a). These rows are flagged in the sheet as defects or as needing a different default. Each one needs a clinical or product decision before the default changes:

| Field | Android today (default profile) | Sheet recommends |
|---|---|---|
| Name fields, Village/Town/City | names: no text rule (mandatory only); village: letters in any script plus space, hyphen, apostrophe, starting with a letter (a fixed `pattern`) | letters in any script plus space, hyphen, apostrophe |
| DOB / Age under 13 | `belowMinAge: "block"` | soft warning |
| Birth weight | no range in code (Android has none); the admin's min/max is applied when sent (decided 2026-12-09) | about 300–7000 g, plus an LBW alert (no alert is built) |
| Temperature (all) | °F, 89.6–109 | per-country unit (°C for NP, IN, BD) |
| Location (Setup) | shown | hidden, taken from the user profile |
| Video call | on | off by default, enabled per deployment |
| Mobile | digits, length and calling code from the client profile (IN +91 / 10, NP +977 / 10) | per country (BD is 11 digits) |
| Postal code | digits, length from the client profile (`postalCodeLength`: IN 6, NP 5) | per country (NP 5, IN 6, BD 4) |
| Address | country, province, district | N levels per country |
| Rupture before EDD − 4 weeks | `ruptureVsEdd` is a hard block | soft warning (Cross-field Rules row 7) |
| Medicine dose | min 0, no maximum | a maximum (sheet marks "no max" as a defect) |

Places where the sheet does not match Android's current code are parked in [SHEET_OWNER_QUESTIONS.md](SHEET_OWNER_QUESTIONS.md).

## Audit: open items

The 2026-11-27 audit against the sheet found every field row covered. These items can't be settled in this document.

**Blockers.** These need a decision or a backend change before the app can build against this document.
1. **Facility and role scope.** Hospital ID, Bed number, care team and Supervisor Doctor are scoped "Facility"; chat and video call are scoped "Role"; branding is scoped "Partner". This document is one country profile with no layering. Decide between per-facility overrides inside the document (`facilities: { "<uuid>": { overrides } }`) and the API returning the merged document for the user's facility (for example `getPublishedConfig?location=<uuid>`).
2. **Guardrail values.** Config Key rule 1 says every numeric range has an outer bound that an admin can't exceed. The sheet doesn't give those bounds. Clinical needs to supply them, field by field, before the app can clamp anything.
3. **Fields and options that can't be hidden.** The sheet says LCG core fields can't be hidden (marked on Companion, Oral Fluid, Posture, FHR deceleration, Amniotic fluid, Fetal position, Caput, Moulding and Contractions) and that "core" outcome values stay fixed. Neither list is complete in the sheet. Clinical needs to confirm both, including the WHO core risk factors and delivery modes.
4. **Where new values are stored.** Several things need somewhere to live on the server:
   - `configVersion` stamped on each encounter
   - the EDD method used for each case
   - who overrode a soft warning
   - each new option a country adds, which needs an OpenMRS mapping

   None of these has a concept or attribute yet. That's a backend task.
5. **Master data source.** Country, province and district lists, the facility list (Hospital/Maternity), and the users eligible for care-team slots all say `source: "masterData"`. No endpoint delivers them yet.

**Doubts.** Questions for the sheet's owners are parked in [SHEET_OWNER_QUESTIONS.md](SHEET_OWNER_QUESTIONS.md). Until they answer, the JSON keeps the choice noted against each item.

**Handled outside the app document:**
- The SMS gateway and sender ID for Forgot Password (server side).
- The "changed by", "scope" and "clinical sign-off" columns, which belong in the admin panel's own rules.

## Build-time vs server config

Some of this overlaps with the build-time client config (`src/core/config/clients/*`): `calendar`, `phone`, `theme` and logos. In the document those values are `null`, meaning "use the build value", until the team decides which side owns them.

## Change from the current RN config types

The earlier shape (`featureFlags`, `motherRegFields`, `homeScreen`, `supportedLanguages`) in `config.types.ts` and `src/__mocks__/configResponse.json` was removed on 2026-11-26; nothing read it. For reference, this is how it maps:

| Current | New |
|---|---|
| `featureFlags.chatSection`, `videoCallSection` | `features.chat.isEnabled`, `features.videoCall.isEnabled` |
| `featureFlags.postpartumMonitoring` | `features.stage4.isEnabled` |
| `featureFlags.stage3Features` | dropped: Stage 3 is always on |
| `homeScreen` (sections, order, labels) | not in the sheet; dropped (no screen read it) |
| `motherRegFields.{personal,address,other}` with `p_` / `a_` keys | `screens.registration.sections[...]` with plain keys |
| `supportedLanguages: string[]` | `locale.languages[]` |
| other `featureFlags` (`partographSection`, `hmisReportingSection`, ...) | not in the sheet; keep or drop as a product decision |
