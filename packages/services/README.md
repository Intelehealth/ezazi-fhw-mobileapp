# `@ezazi/services`

Domain services shared by the apps (HLD v3 §9.III: "business logic, domain services"). Pure business logic over `@ezazi/schemas` and `@ezazi/clinical-rules`: no React, no network, no storage (eslint enforces this).

## `config/`: resolving a published config

```ts
resolveConfig(sent: unknown, { profile, fallback, applyClinicalOverrides?, fallbackIsParsed? }): ResolveResult
resolveFallbackConfig(fallback, profile, { fallbackIsParsed? }): ResolvedConfig  // throws only if the fallback is broken
```

`sent = null` resolves the fallback alone. `fallback` is the app's built-in document (its behaviour with no server config). Each app passes its own; the mobile one is `apps/mobile/src/core/config/published/runtime/default.json`. `applyClinicalOverrides` (default false) lets the server's clinical numbers through, after clinical sign-off. `fallbackIsParsed` skips the zod pass over a fallback already in validated form.

| Export | What it is |
|---|---|
| `ResolvedConfig` | `{ configVersion, origin, document, fields, ranges, alerts, riskScore }`, deep-frozen |
| `fields` | `Record<FieldPath, FieldConfig>`: one lookup per field, built once |
| `ranges`, `alerts` | `{ stage1, stage2 }`: a `ResolvedRangeTable` / `ResolvedAlertTable` each, for the clinical-rules checks |
| `riskScore` | `ResolvedRiskScore`, for `computeVisitRisk` |
| `ClinicalTables` | The type of `ranges`, `alerts` and `riskScore` together |
| `ConfigIssue`, `isRejecting` | Why something was not used as sent: the schema's kinds plus `range`, `conflictingRange`, `alert`, `risk` |
| `CLINICAL_SCREENS` | The screens whose fields and sections are locked (interim) |
| `MAX_PATTERN_LENGTH` | Longest server `pattern` compiled (200); longer ones are dropped |
| `MONITORING_STAGES`, `hasPackageRange`, `hasPackageAlert` | Which stages and keys have clinical-rules ranges and alert thresholds |

### What `resolveConfig` does

0. **Reads the sender's shape** (`ingest.ts`, ADR-0012): `version` is read as `configVersion`, and a field nested under an option (`options[].children`) is lifted beside its parent.
1. **Checks the envelope:** an object with a supported `schemaVersion` and a `configVersion` that is a whole number of 1 or more.
2. **Merges onto the fallback.** A missing key keeps the fallback value. So a rule the server sends wins and a rule it doesn't send stays from the fallback. On a form screen (Setup, Registration, Visit Details), when the server sends one length bound and the fallback's other bound contradicts it, the fallback's bound is dropped instead of the document being rejected (`dropContradictedBound`, `merge.ts`). Fields, sections, inputs, options and rules match by `key` or `value`; an entry the app has no code for is dropped (`unknownEntry`), a repeated one keeps the first (`duplicateEntry`). Other lists (languages, medicines, logos) are replaced whole. Unknown top-level, feature and screen keys are logged (`unknownEntry`); a `stage3` switch is one of them, because Stage 3 is always on.
3. **Drops label keys that are not language codes** (`invalidLabelKey`).
4. **Validates** with `publishedConfigSchema`. A `null` the contract has no null for takes the fallback's value, found by entry key (`nullReplaced`); where the fallback has none (an optional key, or an entry of a list replaced whole) the key is left out (`nullDropped`), and a required key left out rejects. Any other wrong type puts back only the unit it sits in (`dropped`, reason `structure`: the field, a care-team slot, a block such as `features.chat`, one entry of a list replaced whole) and validates again; a fault in `schemaVersion`, `configVersion` or `profile` rejects the document (`structure`). ADR-0010.
5. **Drops a pattern that is too long or doesn't compile**, inputs included (`invalidPattern`).
6. **Normalises:** a form-screen field or Registration section that is not in `HIDEABLE_FIELDS` stays shown (`normalised`, `notHideable`); then a hidden field is not mandatory (`normalised`, `hiddenNotMandatory`); duplicate languages and medicines keep the first.
7. **Checks the rules.** The structural rules (`checkDocumentRules` from `@ezazi/schemas`) and the clinical locks: no field or section of a clinical screen (Stage 1, Stage 2, their End Stages, Stage 3, Stage 4, End Stage 4) may be hidden, and no option disabled (`lockedFieldHidden`, `lockedSectionHidden`, `lockedOptionDisabled`). A break is repaired, not rejected (ADR-0010, `repairRule` in `tolerate.ts`): `minNotBelowMax` puts back that field's two bounds, `minLengthAboveMaxLength` its two lengths, `unknownDateField` its date and time limits, a hidden locked field or section its flags, a disabled locked option that option, `oneDefaultLanguage` the language list, `careTeamSlots` the care team, each logged `dropped`. A rule with no repair still rejects.
8. **Reports values this version doesn't use** (`notApplied`): alert numbers and min/max with no clinical-rules owner, and, while `applyClinicalOverrides` is off, every clinical number that differs from the code (`awaitingClinicalSignOff`).
9. **Resolves the clinical numbers** per monitoring stage in three layers (server, client profile, Android base) through clinical-rules `resolveRangeTable`, `resolveAlertTable` and `resolveRiskScore` (`range`, `alert`, `risk`). A value equal to the code is not an override. One range sent from two places (`infusionRate` under oxytocin and IV fluids) must match, or neither is used (`conflictingRange`).

A **rejected** result (envelope, version, profile, or a fault the fallback itself has) carries no config: the caller keeps the config it already has.

## Run

```
npx tsc --noEmit && npx eslint "src/**/*.ts" && npx vitest run
```
