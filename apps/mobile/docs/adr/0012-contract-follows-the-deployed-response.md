# ADR-0012: The contract follows the deployed Phase 1 response

- **Status:** Proposed (web lead sign-off pending: `packages/schemas` and `packages/services` are shared)
- **Date:** 2026-12-28
- **Decided by:** Mobile module owner
- **Supersedes:** ADR-0007 where they differ (Visit Details as a flat list, `derivation`, alert bounds)

## Context
`getPublishedConfig` is deployed. Its response is the same for every client of the API, so the app adapts to it. The app
dropped several of its properties without using them, and the Visit Details sections whole.

## Decision
- **Visit Details has sections** like Registration: `admission`, `obstetricHistory`, `labourDetails`. Paths are
  `visitDetails.<section>.<field>`. A section can't be hidden.
- **`inputType` on a field is what it holds** (`DATA_TYPES`), not a widget. On a text field, or a
  number with a length (phone, PIN), it sets the characters accepted and wins over `validation.inputType`. Measured numbers
  keep their clinical range only.
- **`formula`** replaces `derivation`. It describes the calculation; the app does not evaluate it.
- **`alert` is the normal range:** `min`, `minInclusive`, `max`, `maxInclusive`. `alertBounds` turns it into the four bounds
  of `@ezazi/clinical-rules`. Server alert numbers still wait for clinical sign-off (ADR-0004).
- **`options[].children`** holds the fields an option reveals. The resolver lifts them beside their parent, so the path is
  the same nested or flat, and keeps the link on the child as `shownWhen`. `isFieldShown` answers from it, and
  `useScreenConfig` neither draws nor checks a child whose option is not picked. Stage 3 keeps the rule of
  `@ezazi/clinical-rules` (it also decides what is validated and stored); a test proves the response nests the same way.
- **`version`** is read as `configVersion`, the name the app and `config.db` keep.
- Address level `province` is `state`, with `inputType`, `isEditable` and `multiSelect`. `parityVsAge` adds `enforcement`
  and `warnWhen`. `themeConfig`, `publishedAt`, `publishedBy` and `locale.temperatureUnit` are accepted.
- Added: `profilePhoto`, `primaryDoctor`, `secondaryDoctor`, the "Not yet breastfed" option. Removed until the product owner
  confirms: Hospital / Maternity.

## Consequences
- Accepted is not applied: no screen reads `themeConfig` yet, and only Setup and Stage 3 read the published config.
- The bundled defaults differ from the response on purpose in: labels (translations), name and address text rules (the
  screen's own; Nepal shares the defaults), phone and postal lengths (client profile), and the earliest Stage 3 dates
  (checked on Save).

## Evidence
`phase1Response.test.ts` runs the response as sent and checks every property of every field; `ingest.test.ts`.
