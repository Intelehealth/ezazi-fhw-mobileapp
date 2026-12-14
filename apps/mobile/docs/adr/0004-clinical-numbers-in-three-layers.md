# ADR-0004: Clinical numbers resolve in three layers; server values wait for clinical sign-off

- **Status:** Accepted
- **Date:** 2026-12-01
- **Decided by:** Mobile module owner (server values become active only after clinical sign-off)

## Context
- The labour module has per-client rules: input ranges (`RANGE_PROFILES` over `BASE_RANGES`), alert thresholds
  (`ALERT_THRESHOLDS`) and risk score numbers (`RISK_SCORE`), all in `@ezazi/clinical-rules`.
- Admins may change range min/max from the admin panel (decided 2026-11-26), and the same is wanted for alert thresholds
  and risk numbers: "if the admin panel sent it, use it; otherwise the code".
- The first fallback document repeated the code's numbers, so it always overrode a client profile.
- HLD v3.3 keeps clinical thresholds as Android's unless Clinical Lead signs off a change; a server unit (°C) applied to a
  °F field would block normal readings and pass dangerous ones (found by the API-change probes).
- Layers 1–2 are existing clinical-rules practice. Layer 3 is part of the configurability feature of ADR-0001 and shares
  its sign-off; until then it is switched off, so nothing departs from the HLD at runtime.

## Options considered
- **Server values replace the code tables.** Simple; any mistake reaches the bedside.
- **Code only.** Safe; admin changes impossible.
- **Three layers with guardrails, server layer off until sign-off.** More code; nothing clinical changes by accident.

## Decision
- Per field and per bound, highest wins: (3) admin config, cached in `config.db`; (2) the client profile in code
  (`RANGE_PROFILES`, `ALERT_PROFILES`, `RISK_PROFILES`, empty = Android); (1) the Android base.
- A server value equal to what layers 1–2 already give is not an override.
- Guardrails in `@ezazi/clinical-rules`: ranges inside outer limits (interim: the input box), sent **with** their unit
  and decimals and in the package's ones; alert numbers only for bounds Android already has, inside the stage's input
  range, bounds not crossed, and a strict bound never on the range's edge (`below` = min, `above` = max can never
  fire); risk numbers ≥ 0 with `mediumFrom` below `highAbove`. A bad value drops only itself. One range sent from two
  places (`infusionRate` under oxytocin and IV fluids) must be the same in both, or neither is used.
- `APPLY_CLINICAL_OVERRIDES = false` (`src/core/config/published/runtime/fallback.ts`): until clinical sign-off, server
  clinical values are logged `notApplied` (`awaitingClinicalSignOff`) and layers 1–2 apply. Turning it on is a clinical
  change: record who and when in CONFIG_CONVENTIONS first.
- Interim, until the clinical team names the core fields: every field and section on a clinical screen (Stage 1,
  Stage 2, their End Stages, Stage 3, Stage 4, End Stage 4) is locked: config can't hide it or disable its options.
- The fallback `default.json` carries none of the numbers clinical-rules owns.
- A card's alert codes are saved with it, so old cards keep the codes they were made with. The `Visit Risk` attribute is
  recomputed on every save from the saved codes and the risk numbers in use at that moment.

## Consequences
- Wiring screens to the resolved tables (`useRangeTable`, `useAlertTable`, `useRiskScore`, the optional table parameters
  of `getAlertCode` and `computeVisitRisk`) is screen work (IMPLEMENTATION_PLAN step 4); until then the code layers
  apply everywhere.
- Today capture uses the Android base for alerts and risk (`getAlertCode` without a table in `save/newCardObs.ts`,
  `save/editedCardObs.ts`, `useCaptureForm.ts`; `computeVisitRisk` without a score in `labourRepository.ts`;
  `getStepperSpec` reads `ALERT_THRESHOLDS`). That is right while the profiles are empty and layer 3 is off; the wiring
  must pass the resolved tables to all of them, including the profile layer.
- **Before `APPLY_CLINICAL_OVERRIDES` is turned on**, all of these must be done and recorded in CONFIG_CONVENTIONS §4:
  1. Clinical outer limits for every range, replacing the input box, including how far each may narrow.
  2. Allowed bands for every alert bound per field and stage; after resolving, every effective bound must still fire
     inside the resolved range (a narrowed range can make the base alerts unreachable; not checked yet).
  3. Lower and upper limits and the step for the risk numbers (today a huge `redObs` gives "Infinity" as Visit Risk).
  4. Whether Stage 1 and Stage 2, and the oxytocin and IV-fluid infusion rates, may differ.
  5. The core-field list, and which properties of a clinical field config may change: hide, mandatory, editable,
     default value, labels and option labels, `isAlert`, text rules (a text rule can make a mandatory field impossible
     to fill, and a short pattern can be slow enough to freeze typing). Also whether Visit Details risk factors,
     rupture of membranes and `crossFieldRules` count as clinical.
  6. What happens to clinical numbers already cached when the switch turns on (they become live with no new publish),
     and how a bad clinical document is rolled back (a `configVersion` can only go up; Reset app clears `config.db`).
  7. Engineering confirmation that save, the stepper and Visit Risk use the same resolved tables (above).
- Not covered by the guardrails and owned by the backend: the document is unauthenticated and unsigned (the sha256 in
  `config.db` only detects corruption).
- Exception (2026-12-09, ADR-0008 item 8): the Stage 3 birth weight bound has no code layer, so it is applied from the
  admin config through its own resolver and not held back by `APPLY_CLINICAL_OVERRIDES`.
- `default.json` carries some numbers clinical-rules does not own (Stage 4 vitals, gravida, contractions,
  medicine dose). No code reads them as limits (`FieldView.validation` is text rules only); they describe the sheet.
- The fallback marks Stage 1/2 fields mandatory while Android saves treat every field as optional: wiring `required`
  from config on capture cards needs the core-field list first.
- The clinical team owes: the items above and the sign-off.

## Evidence
`packages/clinical-rules/src/ranges/{resolveRanges,resolveAlerts,resolveRiskScore,alertThresholds,riskScore}.ts` and
`__tests__/clinicalLayers.test.ts` · `packages/services/src/config/{ranges,lockedFields}.ts` and tests ·
`apps/mobile/src/core/config/published/__tests__/fallback.test.ts`.
