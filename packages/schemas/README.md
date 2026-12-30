# `@ezazi/schemas`

Zod schemas shared by the apps and the backend (HLD v3 §9.II and v3.3: "Zod schemas shared with backend"). Pure: depends on **zod only**. No React, no network, no storage, nothing clinical (eslint enforces this).

## `publishedConfig/`: the `GET /api/config/getPublishedConfig` contract

| Export | What it is |
|---|---|
| `publishedConfigSchema`, `PublishedConfig` and the field/option/section types | The zod schema of a whole document, and its types. Also reads the app's own fallback (version 0) |
| `publishedConfigResponseSchema` | What the server must send: the same shape, with `schemaVersion` 1 and `configVersion` a whole number of 1 or more. The JSON Schema is made from it |
| `SUPPORTED_SCHEMA_VERSIONS` | Document shapes this contract reads |
| `FIELD_PATHS`, `FieldPath`, `listFields` | Every configurable field, `screen.field` or `screen.section.field`, as a typed union |
| `checkDocumentRules` | Structural rules a document must keep. Any issue means the document is not valid as authored (the backend should refuse it); the app does not reject the whole document for it but puts back the unit (ADR-0010, `@ezazi/services`): mandatory implies enabled; on a form screen only `HIDEABLE_FIELDS` hidden and no Registration section hidden (`notHideable`); no `LOCKED_MANDATORY_FIELDS` field optional (`lockedMandatory`); min below max; minLength ≤ maxLength; exactly one default language; care-team slots exist. The backend can run the same check before publishing; it is stricter there than the app, which turns a hidden mandatory field into a non-mandatory one and shows a field that may not be hidden, instead of rejecting. |
| `HIDEABLE_FIELDS`, `isHideable`, `FORM_SCREENS`, `isFormScreen` | The form-screen fields an admin may hide (Configurability Matrix: "Yes - toggle" / "Visibility"). One list for the admin panel (grey out the toggle for the rest) and the app (keep the rest shown). Setup LOCATION is not hideable (2026-12-21) and is in `LOCKED_MANDATORY_FIELDS` (2026-12-23): the device's setup key and every sync depend on it. |
| `LOCKED_MANDATORY_FIELDS`, `isLockedMandatory` | The fields an admin may not make optional: form-screen fields (Phase 1 sheet, "Locked mandatory") and the Stage 3 inputs Android requires (ADR-0009). Same use: the admin panel greys out the toggle; the app makes the field mandatory again. |
| `SchemaIssue`, `InvariantRule`, `isRejectingKind` | Why something was not used as sent |
| `textRule`, `textRules`, `inputTypePattern`, `FIELD_RULE_MESSAGE` | Text-field rules from config (required, lengths, input type, pattern) as zod, for forms |
| `publishedConfigJsonSchema` | The contract as JSON Schema (draft 2020-12, what OpenAPI 3.1 uses), from `publishedConfigResponseSchema` |

**Stage 3 has no switch:** the delivery form is always on and only its fields are configurable. Stage 4 has one (`features.stage4`).

Clinical checks (locked fields and sections, ranges) and resolving a document onto the app's fallback are in **`@ezazi/services`**.

## Examples

- `examples/publishedConfig.example.json`: a full server response with English labels. Tests check it is valid and that the mobile app accepts it as sent.
- `examples/publishedConfig.schema.json`: the JSON Schema for the team building the API. Regenerate it after any schema change: `npm run export:json-schema -w @ezazi/schemas` (a test fails until you do).

## Run

```
npx tsc --noEmit && npx eslint "src/**/*.ts" && npx vitest run
```
