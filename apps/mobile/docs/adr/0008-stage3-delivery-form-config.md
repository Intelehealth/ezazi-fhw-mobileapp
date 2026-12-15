# ADR-0008: The Stage 3 delivery form reads its config through one small hook; Android's required inputs are locked mandatory

- **Status:** Proposed (clinical sign-off of the lock list and of the open points below pending). Rejection wording in items 3, 5, 8 and Consequences is superseded by ADR-0009 (field-level tolerance): the offending flag is skipped, not the document.
- **Date:** 2026-12-09
- **Decided by:** Mobile module owner
- **Supersedes:** nothing (extends ADR-0007's field list and the interim clinical lock of CONFIG_CONVENTIONS §3)

## Context
- Stage 3 (Delivery Details, shown to users as "Delivery Outcome") is a form of 26 inputs in three sections
  (`stage3.deliveryDetails`, `stage3.placentaAndMembranes`, `stage3.newbornDetails`). All 26 are already in the
  contract (`FIELD_PATHS`) and in the bundled fallback (`default.json`). Stage 3 has no switch: it is always on.
- The fields are admin-configurable (Configurability Matrix, Phase 1 sheet). Android is the functional specification
  (`whitelabel-master`); the HLD (v3.3) decides structure: rules live in `@ezazi/clinical-rules` (risk R-12), the
  contract in `@ezazi/schemas`, merge and lock code in `@ezazi/services`, mobile only reads the result.
- `useScreenConfig` (CONFIG_CONVENTIONS §2a) is typed to the three form screens, whose lists `FORM_SCREENS`,
  `HIDEABLE_FIELDS` and `LOCKED_MANDATORY_FIELDS` drive hiding rules in `@ezazi/schemas` and `@ezazi/services`.
- `useField(path)` already works for any `FieldPath`, Stage 3 included: visible, required, editable, label override,
  enabled options, text rules, date and time limits (`FieldView.limits`).
- Android requires every Stage 3 input except two (placental or cord abnormality, type of stillbirth); a "Please
  specify" input is required while it is shown, and the live-birth inputs only for a Live Birth
  (`WomenDeliveryDetailsActivity.kt`; `@ezazi/clinical-rules` `DELIVERY_FIELDS[].required`).
- Until now `isMandatory: false` on a Stage 3 field was not refused, so an admin could have made a required clinical input
  optional.

## Options considered
- **Add `stage3` to `FORM_SCREENS` and use `useScreenConfig`.** It would also turn on the form-screen hide rules and the
  `{ mode: 'edit' }` read-only logic for a clinical screen, change `@ezazi/schemas` behaviour the web admin panel
  mirrors, and mix clinical and non-clinical locks in one list. Rejected: the most invasive.
- **Build a schema-driven form engine from the document.** Fields, order, control types and conditions would then be
  configurable, which Android and the HLD forbid (lift-and-shift; clinical rules in code). Rejected.
- **A thin hook over `useField` plus a path map (chosen).** No schema or contract change; web untouched.

## Decision
1. **One hook, no new mechanism.** `useDeliveryField(inputId)` (`@/core/config/published`) is `useField` for the config
   path of a package input. The map `DELIVERY_FIELD_PATH` lives in `@ezazi/services` (it needs both
   `@ezazi/clinical-rules` ids and `@ezazi/schemas` paths) and is typed `Record<DeliveryFieldId, FieldPath>`, so a new
   package input with no path fails to compile; a test keeps it equal to the Stage 3 `FIELD_PATHS`. The screen is
   wrapped in `<PinnedConfig>`. `useScreenConfig` and `FORM_SCREENS` are unchanged.
2. **What config may change on Stage 3:** labels; the text rules of the "Please specify" inputs; date and time limits
   (`minDate`, `maxDate`, `minTime`, `maxTime`, `interval`); and `isMandatory` of the two inputs Android leaves optional.
   The bundled default sets no earliest day on the delivery or placenta date (2026-12 decision, Android parity: its pickers
   stop only at today); Save still rejects a delivery not after the active-labour time and a placenta before the delivery,
   with the same messages. An admin `minDate` is clamped so it never hides a day Save accepts.
   **What stays in code:** which inputs exist and their order, control types, stored values, concept ids, and every
   condition (tear to degree, "Other" to its text, abnormality to details, "None" exclusive in AMTSL, Stillbirth hiding
   the live-birth inputs). These are `@ezazi/clinical-rules` (`isDeliveryFieldVisible`, `validateDelivery`); the config
   never duplicates them.
3. **Locked mandatory.** `LOCKED_MANDATORY_FIELDS` now lists every Stage 3 input the package requires (24 of 26). A
   document that makes one optional is flagged by `checkDocumentRules` (`lockedMandatory`) on the backend side; the app makes it
   mandatory again (`normalised`) and never rejects the document (ADR-0009). "Mandatory" applies only while the input is shown, so the conditional inputs are listed too.
   `placentaCordAbnormality` and `typeOfStillbirth` are not locked: Android leaves them optional. A services test ties
   the list to `DELIVERY_FIELDS` so the two cannot drift.
4. **Nothing on Stage 3 may be hidden, and no option disabled** (the interim clinical lock stays, also for the two optional
   inputs). Whether any Stage 3 input may become hideable is an open clinical question.
5. **Option values are stored data.** Config can change a label or nothing; a renamed or added `value` is dropped
   (`unknownEntry`) and Android's value stays; a disabled option is ignored (it stays enabled, `dropped`, ADR-0009). Tests pin both.
6. **The bundled document follows Android exactly.** Parity test: `default.json` Stage 3 options, multi-select flags and
   mandatory flags equal the package's; APGAR options are 0 to 10; the placenta interval is 30 (warn) and 60 (max) minutes.
   Fixes made with this ADR: placental or cord abnormality and type of stillbirth are not mandatory (Android); the
   anomaly-type list is multi-select (Android); **birth weight carries no min, max or unit** (Android has no range; decided
   2026-12-09).
8. **Birth weight limits come from the admin only (decided 2026-12-09).** There is no code default (Android has no
   range); a min and/or max the server sends for `stage3.newbornDetails.birthWeight` is applied, not ignored.
   `@ezazi/clinical-rules` `resolveBirthWeightBounds` is the guardrail: whole grams, inside 0 to 99999 (what the 5-digit
   input holds), unit `g` or none. A bad side drops only itself (issue `birthWeightBound`: `notWholeNumber`,
   `outsideOuterLimit`); a unit that is not grams, or min above max, drops both. The bound is not one of the clinical
   numbers held back by `APPLY_CLINICAL_OVERRIDES`: that switch protects values that already have a code layer
   (client profile, Android base), and birth weight has none, so there is nothing awaiting sign-off to protect against;
   it has its own resolver (`resolveBirthWeight` in `@ezazi/services`, `ResolvedConfig.birthWeight`), not the
   range-table path. The screen reads it with `useBirthWeightBounds()` and passes it to `validateDelivery` as
   `context.birthWeightBounds`; the new reason `outOfRange` (with the bounds in the error) is enforced when a weight
   is entered for a Live Birth only (a configured minimum must never block recording a small stillbirth), and is a new
   rule, not Android's. A min equal to or above the max
   is a contract fault (`minNotBelowMax`); the app drops only the birth weight range, both bounds, and uses the rest of the
   document (ADR-0009).
   <!-- Corrected 2026-12-15: the bound applies to a Live Birth only, as the code and the package README already said. Original text kept for reference:
   the new reason `outOfRange` (with the bounds in the error) is enforced whenever a weight is entered, Live Birth or
   Stillbirth, and is a new rule, not Android's.
   -->
7. **Offline:** without a server document or cache the bundled Android document answers, so the form works unconfigured.

## Consequences
- **Web admin panel:** must grey out the "mandatory" toggle for the 24 locked Stage 3 inputs and the hide toggle for all
  26, from the same lists (`LOCKED_MANDATORY_FIELDS`, `FIELD_PATHS`), or phones skip those flags (the field stays as the app has it; ADR-0009).
  Option `value` strings are not editable; only labels.
- **Web code and Dockerfile:** unchanged. The package set is the same; `@ezazi/services` gained one export, no new package.
- **Screen phase:** the screen must apply `required` on top of the package rule (an admin may make the two optional inputs
  mandatory), apply `limits` (including the "delivery time is read with its date" rule and the placenta interval), and
  never show or require an input the package hides.
- **Open for clinical sign-off:** the lock list (items 3 and 4); whether placental or cord abnormality and type of
  stillbirth may become hideable; birth weight outer guardrails (0 to 99999 g, item 8; the sheet suggests about 300 to 7000 g, which is the admin's to set; no LBW alert is built); the
  asymmetry of Android's "future" check (delivery must be before the current minute, placenta may equal it).
- **Open for the sheet owner:** twins (`repeat.maxCount`), AMTSL dose units, and the unused `viabilityThresholdWeeks`,
  `codingStandard` and `classificationStandard` keys.
- The app is lenient, the backend strict: a document that makes a locked Stage 3 input optional is refused by
  `checkDocumentRules` (what the backend should run before publishing), while the app normalises it (mandatory again) and
  logs it, so phones keep working while the admin panel is fixed.

## Evidence
- `packages/services/src/config/stage3Paths.ts`, `__tests__/stage3Locks.test.ts`.
- `apps/mobile/src/core/config/published/stage3.ts`, `__tests__/stage3.test.tsx` (fallback only, label override, text and
  date limits, locked mandatory, hide rejected, renamed option, cached document, pinned config, Nepal equals default,
  `default.json` parity with the package).
- Android: `stage3/activities/WomenDeliveryDetailsActivity.kt`, `res/values/arrays_ezazi.xml` (see the
  `@ezazi/clinical-rules` README Stage 3 section for line references).
