# Configurability: implementation plan (mobile)

Status: **§17 steps 1–3 built and device-checked (2026-12-01)**: contract and packages, `config.db`, runtime and guards, developer API. Step 4 (first screen use) is next. The rules now live in [`../CONFIG_CONVENTIONS.md`](../CONFIG_CONVENTIONS.md) and the decisions in [`../docs/adr/`](../docs/adr/README.md). This file is kept as the record of the original design (2026-11-26) and why.

**Changed on 2026-12-01 (the ADRs win where this file differs):**

| Section here | Now | Decided in |
|---|---|---|
| §1 decision 6, §4, §5: one package `@ezazi/published-config` | Contract in `@ezazi/schemas`, resolver in `@ezazi/services`, fallback `default.json` in the app; `@ezazi/types` waits for OpenAPI | ADR-0002 |
| §6.3 ranges; "alert thresholds stay in code" | Three layers (server, client profile, Android base) for ranges, alert thresholds and risk numbers; server layer off until clinical sign-off; unit/decimals checked; every clinical screen locked (interim) | ADR-0004 |
| §7 storage: one AsyncStorage key | `config.db`, one raw document with checksum, keyed by profile and server | ADR-0003 |
| §8 fetch: foreground after 6 h | 2 h (HLD §12.3); no overlay; https only in production; ≤ 1 MiB; HLD envelope accepted; `configVersion` ≥ 1 required | CONFIG_CONVENTIONS §6 |
| §6.1 rejections | `null`, bad label keys and patterns, hidden-mandatory and duplicates are corrected and logged, not rejected | CONFIG_CONVENTIONS §1 |
| §14 budget | Fallback trusted (5 ms on the tablet); cached config applied ≤ 300 ms (~185 ms) | ADR-0005 |
| Contract ownership | App designs it, web implements the API; joint sign-off pending | ADR-0001 |
| §5, §6.1, §17 step 4: Stage 3 and Stage 4 switches, "stage4 needs stage3" | Stage 3 is always on (no switch; only its fields are configurable); Stage 4 keeps its switch; that rule is gone | ADR-0001 |
| §6.1 locks | Sections of clinical screens are locked too; a `null` with no fallback value is left out (`nullDropped`) | ADR-0004, CONFIG_CONVENTIONS §1 |
| §18, HLD gaps | Not built and open points (push, scope, `/api/v1`, triggers, Sentry, fail-open) | ADR-0001 |

Related files in this folder:
- `README.md` explains the response shape and the audit against the sheet. The shape itself: `packages/schemas/examples/publishedConfig.example.json` (with a JSON Schema next to it); the app's fallback: `apps/mobile/src/core/config/published/runtime/default.json`.
- `SHEET_OWNER_QUESTIONS.md` holds the parked questions for the sheet's owners.

The pattern comes from the Intelehealth FHW app (`getPublishedConfig`, `:config` module, branch `development_master`). The design keeps its idea and fixes its weak points (see §2).

---

## 1. Decisions

| # | Decision | Date |
|---|---|---|
| 1 | **Validation ranges come from the server.** An admin may change only the **min and max** of a range. The values in `@ezazi/clinical-rules` today are the defaults. A server value is accepted only inside that field's outer limit (§6.3). The unit, the decimals and the field itself never change. | 2026-11-26 |
| 2 | **Labels:** translation keys (`en`/`hi`/`ne` locale files) by default. A server label is an optional per-language override. | 2026-11-26 |
| 3 | Stamping the config version on records is **parked** until the product owner answers. The design leaves room for it (§13). | 2026-11-26 |
| 4 | The list of core fields and options that can't be hidden comes from the clinical team. | 2026-11-26 |
| 5 | The outer limit for each range comes from the clinical team. Until then, the interim limit in §6.3 applies. | 2026-11-26 |
| 6 | The config contract is its **own package**, `packages/published-config` (`@ezazi/published-config`). | 2026-11-26 |
| 7 | **No backend work.** The design must work with the endpoint as it is: no ETag, no facility or role scope, no stamp attribute. | 2026-11-26 |
| 8 | The rule for switching a module off during an active episode is **parked** until before go-live. Only the "open form keeps its config" rule (§9) is built now. | 2026-11-26 |

Decision 1 changes ARCHITECTURE_RULES §7, §7a and §9, which say range values are "never fetched at runtime". Step 1 updates them in the same PR as the code. The old lines are commented out with the date and reason, following the doc rules. The rest of §7a still holds: fields, options, card schedule, cross-field checks and **alert thresholds** stay identical in code. Alert bands in the response are read but **not applied** until a separate decision.

---

## 2. Why not copy FHW as it is

| FHW does | Problem | eZazi does instead |
|---|---|---|
| Blocks the first-launch splash on the config call | No network means no app | Bundled default; never waits on the network |
| `clearAllTables()`, then inserts, outside a transaction | Screens can see empty tables; a crash leaves half a config | One atomic write of the whole document |
| Gson ignores Kotlin defaults, so a missing key becomes `false` | A key the server leaves out turns a feature off | A missing key means the bundled default |
| `version` is parsed but never used | Every sync rewrites everything | Apply only when `configVersion` is higher |
| Saves whatever arrives | One bad publish breaks devices | Validate, apply limits, check invariants; otherwise keep the last good config |
| Three flags per field; ranges stay in code | Not enough for the sheet | Ranges, options, length, pattern and labels, inside limits |
| `when (idKey)` plus `if (isEnabled && isMandatory)` repeated for every field | Lots of boilerplate; typos never caught | Typed field paths, `useField`, `<ConfigField>` |
| Room tables plus LiveData | Built for Android lifecycles | A frozen in-memory snapshot plus zustand selectors |
| Worker runs twice per pull sync, with no network constraint | Wasted calls | One request at a time, backoff, fixed triggers |

The parts worth keeping: one published document, a cache on the device, screens reading the cache and never the server, and the server owning the content.

---

## 3. Constraints that come from eZazi

1. **The clinical database exists only while someone is logged in** (ARCHITECTURE_RULES §6). Config is fetched before login and survives logout, so it doesn't live in `localrecords.db`.
2. **Clinical checks live in `@ezazi/clinical-rules`**, keyed today by a build-time `RangeProfileId`. Server ranges have to reach those functions without forking the checks.
3. **The card engine runs as a headless background task** (`CardScan`, `index.js`) with no React. Config must be readable from plain code, from disk.
4. **Web calls the same endpoint** but reads none of its fields and doesn't import `@ezazi/clinical-rules`. Nothing in `apps/web` changes.
5. **In this repo, only the Stage 1/2 capture cards are built.** Patient Registration and Visit Details already exist on another branch; config is added to them later, screen by screen. Stage 3 and Stage 4 are built config-aware from the start.
6. Calendar, phone, theme and assets stay **build-time** (`ClientConfig`). The server config doesn't override them yet; see `README.md`, "Build-time vs server config".

---

## 4. Architecture

```
packages/published-config  (pure TS + zod; no React Native)            built in step 1
  src/schema.ts       zod schema of the response; types inferred from it
  src/paths.ts        FIELD_PATHS / FieldPath ("stage1.pulse", "registration.personal.firstName", …)
  src/merge.ts        lays the server document over the bundled one (keyed lists by key/value)
  src/invariants.ts   whole-document rules (stage4 needs stage3, locked fields stay on, …)
  src/ranges.ts       per-stage range overrides → clinical-rules resolveRangeTable
  src/resolve.ts      resolveConfig / resolveBundledConfig → ResolvedConfig
  src/default.json    the bundled default (Android values, configVersion 0, no labels)
  examples/server-response.example.json   a full response with English labels

packages/clinical-rules  (additive only)                               built in step 1
  ranges/rangeLimits.ts     RANGE_OUTER_LIMITS (interim: the input box)
  ranges/resolveRanges.ts   resolveRangeTable(profile, overrides) → { table: ResolvedRangeTable, issues }
  fields/lockedFields.ts    LOCKED_FIELD_IDS (interim: every Stage 1/2 field)
  existing checks           take a RangeSource: a profile id or a ResolvedRangeTable

apps/mobile                                                            built in steps 2–3
  src/core/services/storage/published-config-storage.ts   one AsyncStorage key, one envelope
  src/core/api/config.api.ts                        the one caller of the endpoint
  src/core/config/published/runtime/configStore.ts  zustand snapshot; hydrate, refresh, backoff, triggers
  src/core/config/published/runtime/loader.ts       loadConfigSnapshot() for headless code
  src/core/config/published/hooks.ts                useFeature, useField, useRangeTable, usePublishedConfig
  src/core/config/published/PinnedConfig.tsx        keeps an open form on the config it opened with
  src/core/config/published/ConfigField.tsx         renders nothing for a hidden field
  src/core/config/published/fieldRules.ts           textRule / textRules (required, length, charset, pattern)
  src/core/config/published/index.ts                the only import path for features
```

How data moves:

```
 app start ──► storage.read() ──► resolve(bundled + cached) ──► store.snapshot   (no network)
                                                                        │
 triggers (§8) ──► config.api fetch() ──► schema.parse ──► resolve ──► invariants ──┐
                                                                     pass │  fail   │
                                                     storage.write  ◄──┘  keep   │
                                                     store.snapshot = new    last good, log
                                                                        │
 screens ◄── hooks (selectors) ◄────────────────────────────────────────┘
 headless card scan ◄── loadConfigSnapshot()  (reads the cache, never fetches)
```

---

## 5. The contract (`@ezazi/published-config`)

- **Two versions:**
  - `schemaVersion` is the document's shape. The app lists the versions it supports; a higher one is ignored and logged, meaning "the app needs updating".
  - `configVersion` is the content, raised on every publish.
- **Shape:** `features`, `screens` (one per stage), `crossFieldRules`, `masterData`, `locale`, `branding`, `auth`, as in the example response.
- **Field object:** `key`, `isEnabled`, `isMandatory`, `isEditable?`, `label?`, `validation?` (`min`, `max`, `minLength`, `maxLength`, `charset`, `pattern`), `options?`, `alert?` (read, not applied, see §1).
- **Typed paths:** `paths.ts` derives a string union of every field path from the default document. `useField('stage1.pulsee')` doesn't compile.
- **Pure functions only**, so web, Node scripts and a future admin panel can run the same validation.

---

## 6. Resolution: from document to snapshot

### 6.1 Order (as built in step 1)

1. **Envelope.** The document must be an object with a supported `schemaVersion`; otherwise it's rejected.
2. **Merge onto the bundled default**, key by key. **A missing key means the bundled value.** Never `?? true` and never `?? false`.
   - Fields, sections, inputs, options and rules are matched by `key` or `value`.
   - An entry the app has no code for (an unknown field, or a new option value) is **dropped and logged**, not rejected. It has no stored-value mapping yet.
   - Lists without keys (languages, medicines, logos) are replaced whole.
3. **Parse with zod.** A wrong type puts back only the unit it sits in (ADR-0009, 2026-12-09; the plan first said "rejects the whole document"). Unknown keys are stripped.
4. **Drop patterns that don't compile**, with a log (README, "The field object").
5. **Check invariants.** Any failure puts back only what the rule names and logs `dropped` (ADR-0009; the plan first said "rejects the whole document"):
   - stage4 on requires stage3 on
   - a locked field (`LOCKED_FIELD_IDS`) can't be hidden, nor any of its options disabled
   - `min < max` and `minLength ≤ maxLength`
   - mandatory requires enabled (fields, address levels, care-team slots)
   - exactly one default language
   - care-team escalation names existing slots, within `maxSlots`
6. **Apply range limits** (§6.3). A clamped value is logged with its stage and id.
7. **Report what this version can't apply** (`notApplied`): changed alert bands, and min/max on fields with no package range.
8. **Build lookup maps once, deep-freeze**, and give the result an identity (`configVersion`).

### 6.2 Why not reject the whole document (changed 2026-12-09, ADR-0009)

This plan first rejected the whole document, because taking part of one can produce a combination nobody published. Product decided that one bad field must not cost the others. Each rule now names the one unit to put back to the app's value, so a combination stays safe (Stage 3 has no switch any more); document-level faults (envelope, version, profile) still reject and keep the last good config.

### 6.3 Ranges (decision 1)

- **What can change:** only `min` and `max`, and only for ids that already have a range in `@ezazi/clinical-rules` (`RangeId`).
  - A server range for a field with no package range is ignored and logged. Example: `contractionsPer10Min` has `validation` in the response but no `RangeId`.
  - New ranges are added to the package first.
- **Per stage:** the response has `stage1.pulse` and `stage2.pulse`. `resolveRangeTable` builds **one `RangeTable` per stage**, and the capture form passes the table for its card's stage. Android uses the same values for both stages, and so does the default.
- **Outer limit check:** each value must fit inside its outer limit. The interim limit, until the clinical team gives real ones (decision 5), is:
  - the field's keystroke limit (`INPUT_LIMITS` and `INFUSION_INPUT_LIMITS`: for example 3 digits means at most 999, and decimals keep the package's places)
  - `min ≥ 0`
  - `min < max`
  - the base range's unit
- **When a value is outside:** clamp it to the limit and log it. If clamping breaks `min < max`, use the package value for that range.
- **Who uses the result:** every existing check (`getCardErrors`, `getStepperSpec`, typing checks) through the new overload. Alert thresholds stay in code.
- **Profiles:** `RangeProfileId` stays as the base the overrides apply to. `RANGE_PROFILE` keeps picking it at build time, so builds without a server config behave exactly as today.

---

## 7. Storage

- **One AsyncStorage key**, `published_config_v1`, holding one envelope: `{ schemaVersion, configVersion, fetchedAt, doc }`. It's written with one `setItem`, so it's atomic: either the old or the new document survives a kill.
- It's **not** removed at logout. Config belongs to the deployment, not the user.
- **A corrupt envelope** (bad JSON, failed parse) is deleted, and the app runs on the bundled default until the next fetch.
- **Removed:** the current `config-storage.ts` with its two keys, written by two separate calls.
- **Size:** the document is about 100 KB raw. Under AsyncStorage's Android limits and parsed once per start.

---

## 8. Fetch policy (no backend changes)

| Trigger | Blocks UI |
|---|---|
| App start, after the cache is loaded | No |
| After login | No |
| App back in the foreground and the last successful check is more than 6 hours old | No |
| After a successful pull sync, once the sync engine exists (one call, not one per list) | No |

- **One request at a time:** a second trigger joins the running promise.
- **Failures** back off (1 min, 5 min, 30 min, capped) and reset on success. Timeout is 15 s.
- **Accept only a higher `configVersion`.** The same or a lower version is a no-op, with no write and no new snapshot. A stale proxy can't roll a device back; the server rolls back by publishing a new version.
- The full document is downloaded each time, because there's no ETag (decision 7). It's about 15 KB compressed and only fetched on the triggers above.
- **Today's server response** doesn't match the schema, so it's rejected and the app runs on the bundled default (Android behaviour). The app is fully usable before any backend change.

---

## 9. When a new config takes effect

- A new snapshot replaces the old one in the store straight away.
- **An open form keeps the config it opened with:** `<PinnedConfig>` captures the snapshot on mount, and a capture card never changes fields mid-entry. Lists and navigation read the live snapshot.
- Saved data is never re-validated against a newer config. Alert codes are already saved into `obs.comment` at save time, so history doesn't change.
- Switching a module off during an active episode is parked (decision 8).

---

## 10. What screen developers use

```ts
const stage4On = useFeature('stage4');                       // boolean
const pulse = useField('stage1.pulse');                      // { visible, required, editable, label, range, options }
const ranges = useRangeTable(STAGE.STAGE1);                  // RangeTable for clinical-rules checks
<ConfigField path="registration.personal.middleName">…</ConfigField>
<PinnedConfig>…</PinnedConfig>                                // wrap every form
const schema = textRules({ first: useField('registration.personal.firstName') }, t);   // required / length / charset / pattern
```

- **Labels:** `useField().label` is the server override for the current language if one exists, otherwise `t(labelKey)` (decision 2).
- **Options:** only enabled options, in code order. A saved value whose option was later disabled still displays.
- **Navigation:** screens behind a module switch are left out in `src/navigation/` using `useFeature`. Features don't check module switches themselves.
- **Headless code:** `await loadConfigSnapshot()`, then plain reads. Never the hooks.
- **Clinical checks** stay in `@ezazi/clinical-rules`, fed by `useRangeTable`. `textRules` adds only non-clinical rules.

---

## 11. Bundled default and its parity test

<!-- Superseded 2026-11-26 (built in step 1): parity tests replace a generator; the one-off generator stays out of the repo. Original text kept for reference:
- `default.json` is **generated** from `@ezazi/clinical-rules` (ranges, options, medicines) plus the screen layout. It's never edited by hand.
- A test regenerates it and fails if the committed file differs. A second test checks every range in the default equals `BASE_RANGES` and every option value exists in the package.
- The generator used to write the current `published-config.default.json` becomes a repo script under `packages/published-config/scripts/`.
-->
- `default.json` is plain data, edited by hand.
- **Parity tests** fail when it drifts from `@ezazi/clinical-rules`:
  - every package range equals `BASE_RANGES` in both stages
  - every Stage 1/2 option value exists in the package
  - the medicines equal `MEDICINE_CATALOGUE`
  - the paths equal `FIELD_PATHS`
- Clinical values therefore can't drift, and the rest is layout, which a generator wouldn't know any better than the file does.

---

## 12. Lint rules (step 3)

| Rule | How |
|---|---|
| Features import config only through `core/config/published/hooks` (no store, cache, loader or JSON) | `boundaries` policy plus `no-restricted-imports` |
| Only `core/api/config.api.ts` may call `/api/config/getPublishedConfig` | `no-restricted-syntax` on the URL literal outside that file |
| No `?? true` / `?? false` / `|| true` on config reads | `no-restricted-syntax` on `LogicalExpression` with a config-hook call on the left |
| `core/services/**` and `index.js` use `loadConfigSnapshot`, never the hooks | `no-restricted-imports` override |
| `@ezazi/published-config` imports nothing from React Native or apps | Package eslint, like `clinical-rules` |

Lint can't check that new screens use `<ConfigField>`. That rule goes in `CONFIG_CONVENTIONS.md` and code review.

---

## 13. Room left for parked items

- **Stamp (decision 3):** `snapshot.configVersion` is available to every writer. When the product owner decides, the writer adds a visit attribute or an obs. No other change.
- **Facility or role scope:** `config.api` takes an optional scope, and the cache key gets a scope suffix. Nothing else moves.
- **ETag:** `config.api` sends `If-None-Match` once the server supports it. A 304 is treated like "same version".
- **Alert bands:** the same mechanism as ranges (§6.3), with their own limits, once there's a decision.

---

## 14. Performance budget

| Area | Target | Means |
|---|---|---|
| Cold start | No network wait; read, parse, resolve in **≤ 15 ms** on the 8.7" target tablet (measure in step 2) | Cache first; resolve once; lookup maps |
| Re-renders | Only when `configVersion` changes | Frozen snapshot with stable references; same version means no new object; narrow zustand selectors |
| Range tables | Built once per snapshot per stage | Memoised in the snapshot, not per render |
| Network | No polling; one request at a time; fixed triggers | §8 |
| Disk | One write per new version | §7 |
| Headless | About 1 ms per card scan after the first load | `loadConfigSnapshot` memoised per process |

---

**Measured 2026-11-26 (Node, desktop):**
- Resolving a full server document takes 3.3 ms on average; the bundled default alone takes 0.9 ms.
- The example response is 47 KB raw and 8.5 KB gzipped.
- Hermes on the 8.7" tablet is still to be measured. Expect several times slower, so check the ≤ 15 ms budget on the device before step 4.

## 15. Failure cases

| Case | Result |
|---|---|
| First install, offline | Bundled default (Android behaviour); no dialog |
| Server down, slow or returning HTML | Last good config; backoff |
| Today's server response (old shape) | Rejected; bundled default |
| Server sends a newer `schemaVersion` | Ignored; current config kept; logged |
| Bad structure or failed invariant in one field or block | That unit put back to the app's value, logged `dropped`; the rest applied (ADR-0009) |
| Bad envelope, version or profile | Whole document rejected; last good config kept |
| A range outside its limit | Clamped; logged |
| Corrupt cache | Deleted; bundled default until the next fetch |
| Killed mid-write | Old or new document, never half (single key) |
| Logout, or another user logs in | Config kept; re-fetched after login |

---

## 16. Testing

- **Package (vitest):**
  - schema round-trip of the default
  - golden fixtures: good, bad structure, out-of-limit range, failed invariant, unknown keys
  - invariant cases
  - range resolution per stage
  - the parity tests (§11)
- **clinical-rules:** the new overloads give identical results to the profile versions when there are no overrides (a test over every `RangeId`), and clamping cases.
- **Mobile (jest):**
  - store: cache first, higher version applied, same or lower ignored, single request, backoff, rejection keeps last good
  - cache: atomic envelope, corrupt envelope
  - hooks: label fallback, pinned snapshot in an open form
  - `loadConfigSnapshot` with no React
  - navigation gating
- **On device (step 4):** turn Stage 3 off in a local fixture, and change a pulse range, then check the capture card blocks Save at the new limit.

---

## 17. Steps (one PR each)

| Step | What | Depends on | Done when |
|---|---|---|---|
| 1 ✅ | `packages/published-config`: schema, paths, resolve, invariants, bundled default, parity tests. `clinical-rules`: guardrails (interim), `resolveRangeTable`, `RangeTable` overloads. ARCHITECTURE_RULES §7, §7a, §9 updated. | none | Package tests green; clinical-rules results unchanged with no overrides; mobile and web typecheck unchanged |
| 2 ✅ | Mobile runtime: `config.api` (in `core/api`), storage, `configStore`, `loader`. Replaces `config.types.ts`, `featureConfig.store.ts`, `config-storage.ts`. Bootstrap and login triggers. | 1 | Store tests green; cold-start budget measured |
| 3 ✅ | Developer API: `useFeature`, `useField`, `useRangeTable`, `<ConfigField>`, `<PinnedConfig>`, `textRules`. Navigation gating waits for the first gated screen (none exists yet). Lint rules (§12). `CONFIG_CONVENTIONS.md` written. | 2 | Hook tests green; lint rules have passing and failing fixtures in `eslint-rules.test.cjs` |
| 4 | First use: the stage4 switch; Stage 1/2 capture reads `useRangeTable` and field show/hide + mandatory (core list from the clinical team) | 3, decision 4 | On-device check (§16) |
| 5 | Screen by screen: Registration and Visit Details (already built on another branch) get `<ConfigField>`; Stage 3 and Stage 4 are built with it. Each screen's numeric ranges are added to clinical-rules first | 3 | Per screen |
| 6 | Real outer limits replace the interim ones | decision 5 | Clinical sign-off |
| Parked | Stamp, scope, ETag, alert bands, mid-episode switch-off | §13 | Decisions |

---

## 18. Open items that don't block steps 1–3

- Core field and option list (clinical team), needed for step 4.
- Outer limits per range (clinical team), needed for step 6.
- Stamp (product owner), parked.
- Mid-episode switch-off, parked until before go-live.
- Sheet questions: `SHEET_OWNER_QUESTIONS.md`, parked.
- Audit blockers in `README.md` that need the backend (scope, storage of new values, master-data endpoint) are out of scope under decision 7.
