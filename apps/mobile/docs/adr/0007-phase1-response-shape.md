# ADR-0007: The published config's shape follows the Phase 1 sheet: input type, date limits, care team, parity rule

- **Status:** Proposed (web lead sign-off pending; nothing was published in the old shape)
- **Date:** 2026-12-08
- **Decided by:** Mobile module owner
- **Supersedes:** the field shapes in ADR-0001 where they differ (the contract stays `schemaVersion` 1)

## Context
- The eZazi Configurability Matrix Phase 1 sheet lists, per field, an "Input type today" and the few rules an admin may
  change. The first contract (ADR-0001) copied Android's validation words: `charset` with five named sets, `backEntryWindow`
  and `allowFuture` for dates, `minAgeYears` / `maxAgeYears`, a global `crossFieldRules` list, and a care team with
  `escalation` and per-slot `multiSelect` / `printOnLcg`.
- The response file built for Phase 1 (`Config response revamp - Main Doc.json`) uses the sheet's words and puts each rule
  with the field or screen it belongs to.
- `getPublishedConfig` is not deployed yet, so no real document uses the old shape.
- Nothing in the app reads `backEntryWindow`, `allowFuture`, `crossFieldRules`, the care team or the document `profile`.
  Only `charset` was live (`textRule`, `FieldView`).

## Options considered
- **Keep the old shape and translate in the app.** Two vocabularies for one document, and the web team builds the one the
  app does not read.
- **Accept both shapes for a release.** `charset` and `inputType` do not map one to one (`latinLetters` has no match), so
  an alias would hide a real difference.
- **Change the contract now, while nothing is published (chosen).**

## Decision
- **`validation.charset` becomes `validation.inputType`:** `Text` (any character), `Number` (digits only) or
  `Alphanumeric` (A-Z, 0-9). `allowedSymbols` adds characters to `Number` and `Alphanumeric`. A rule such as "letters only in
  a name" is a fixed rule of the app (`default.json` `pattern`), not a document value.
- **Date and time limits:** `minDate`, `maxDate`, `minTime`, `maxTime` are `{ value, unit }` (negative is the past, 0 is now)
  or `{ field, value?, unit? }` (relative to another field). `interval` is `{ from, maxMinutes?, warnAfterMinutes? }`.
  They replace `backEntryWindow`, `allowFuture`, `minAgeYears`, `maxAgeYears` and the `crossFieldRules` entries for delivery,
  placenta, rupture and back-entry windows. `belowMinAge` stays. A limit may only point at a field the app has.
- **Care team:** 0 to `maxSlots` slots, each `{ key, label?, eligibleRole, isMandatory, displayOrder }`. `escalation`
  (Phase 2) is gone.
- **Parity vs age:** `visitDetails.parityVsAge` `{ isEnabled, minAgeOfFirstPregnancyYears, minIntervalBetweenPregnanciesMonths }`.
- **`profile`:** `{ id, clientName, countryCode, updatedAt }`.
- **`crossFieldRules`** is optional, read and ignored, and removed in a later version. `derivedBy` is removed; a derived
  field carries `derivation`.
- The app hands a screen the date and time limits on `FieldView.limits`; the screen applies them.

## Consequences
- A document in the old shape is not rejected: the app drops the keys it no longer knows and uses its own defaults.
  Rules the old keys carried are lost until the sender moves to the new keys.
- The web lead and the backend build to this shape. The JSON Schema export (`examples/publishedConfig.schema.json`) and the
  example document (`examples/publishedConfig.example.json`) are the contract they copy.
- Any screen that used the old `charset` words (none does) would need `inputType`.
- Phase 1 gaps still open: clinical sign-off on the soft warning under 13, and which fields may be hidden (the hide list is
  unchanged).

## Addendum 2026-12-09: the updated Phase 1 sheet
- New fields (paths in `FIELD_PATHS`, defaults in `default.json`): `registration.personal.gender`,
  `stage3.deliveryDetails.deliveryDate` and `deliveryTime` (replace `deliveryDateTime`), `perinealTear` (now Yes/No) and
  `perinealTearDegree`, `stage3.placentaAndMembranes.placentaDeliveryDate`, `stage3.newbornDetails.apgar1` and `apgar5`
  (0 to 10, live birth only), and `complicationSignsType` (multi-select, options from Android) on both Stage 4 sections.
- A date or time limit, or an `interval.from`, that names a time field (`deliveryTime`) is read together with its date field.
- **Locked mandatory:** `LOCKED_MANDATORY_FIELDS` lists the form-screen fields the admin may not make optional. A document
  that does is refused by `checkDocumentRules` (`lockedMandatory`, the backend's check); the app makes the field mandatory again
  (`normalised`, reason `lockedMandatory`). Ruptured membranes date/time are left out until the sheet says whether they
  may be optional. Clinical screens are already locked whole.
- Labels only in the response: "Parity" for `totalBirth`, "Province/State" for the province level.

## Evidence
- `packages/schemas` tests (26), `packages/services` tests (83), mobile `responseShape.test.ts`: the Phase 1 response
  resolves with no issues over the app fallback, a three-tab document resolves with no issues, and its limits survive.
