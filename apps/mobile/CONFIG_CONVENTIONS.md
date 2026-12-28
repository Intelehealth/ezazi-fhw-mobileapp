# Server-driven config conventions

Read this before you read, add or change anything configurable: a module switch, a field's show/hide or mandatory flag, a label, an option, a text rule, or a clinical number.

Decisions and their reasons: [`docs/adr/`](docs/adr/README.md) (0001–0005). The response format: `packages/schemas` ([README](../../packages/schemas/README.md); example and JSON Schema in `packages/schemas/examples/`). Background and history: [`configurability/IMPLEMENTATION_PLAN.md`](configurability/IMPLEMENTATION_PLAN.md).

## 1. How it fits together

```
GET /api/config/getPublishedConfig            (unauthenticated; whole document; bare or HLD envelope)
  → core/api/config.api   (https only in production; ≤ 1 MiB; envelope unwrapped)
  → @ezazi/services  resolveConfig            (merge onto the app fallback, validate with @ezazi/schemas,
                                               normalise, rules, clinical locks, three clinical layers)
  → core/config/published/runtime             (store in memory, config.db cache, refresh)
  → core/config/published                     (useFeature, useField, <ConfigField>, <PinnedConfig>, …)
  → screens and features
```

| Piece | Where | Job |
|---|---|---|
| Contract | `@ezazi/schemas` (zod only) | schema, structural rules, field paths, text rules, JSON Schema |
| Resolver | `@ezazi/services` | `resolveConfig(sent, { profile, fallback, … })` |
| Clinical numbers | `@ezazi/clinical-rules` | profiles, resolvers and guardrails for ranges, alerts, risk |
| Fallback | `runtime/default.json` + `runtime/fallback.ts` | the app's behaviour with no server config (Android) |
| Fetch | `core/api/config.api.ts` | the only file that names the endpoint |
| Store + refresh | `runtime/configStore.ts` | the one config in memory; when to ask the server |
| Cache | `runtime/storage/` (`config.db`) | the last accepted document, offline |
| Screen API | `core/config/published/index.ts` | hooks, `ConfigField`, `PinnedConfig`, `toFieldView`, text rules |

**Rules of the whole:**
- **Server first; the fallback is a safety net.** A device not yet set up waits at Splash for the server's config before Setup (Retry when unreachable, as the Android FHW app); Setup needs the network anyway. After that the app never waits for the network: it applies the cache (the splash waits ≤ 1 s for it), then asks the server in the background. The fallback (`runtime/default.json`) applies only to what the server did not send, or when its document is rejected or missing.
- **Rule by rule, the server wins.** A rule the server sends (`maxLength`, `inputType`, …) replaces the fallback's; a rule it doesn't send stays from the fallback. Looser works too. One guard on form screens: when the server sends one length bound and the fallback's other bound contradicts it (fallback `minLength` 10, server `maxLength` 8), the fallback's bound is dropped, so the server's rule applies instead of the whole document being rejected.
- **A missing key means the fallback value.** Never "on", never "off".
- **A bad field is skipped on its own; only a document-level fault rejects the document** (ADR-0010). Not an object, unsupported `schemaVersion`, `configVersion` not a whole number ≥ 1 or a bad `profile` block reject the document, and the app keeps the config it has. Any other fault (wrong type in one field, min not below max, a locked field hidden, a locked option disabled, a date limit naming an unknown field, a care team or language list that breaks its rule) puts back just that unit to the app's own value, logs `dropped` with the path, and applies and saves the rest.
- **Small mistakes don't reject:** a `null` the contract doesn't allow takes the fallback value, or is left out where the fallback has none (a `null` inside a list sent whole, such as languages or medicines, rejects: no other entry's value is borrowed); a bad label key or pattern is dropped; a hidden mandatory field becomes not mandatory; duplicate languages or medicines keep the first. Each is logged.
- **The server sends `version`; the app reads it as `configVersion`** (ADR-0012). Fields nested under an option are lifted beside their parent, so a path never changes with nesting.
- **Only a higher `configVersion` replaces the current config.** A rollback is a new, higher version. Versions never reset and are never timestamps.

## 2. Reading config in a screen or feature

Import from `@/core/config/published` only. eslint refuses the runtime folder.

| Need | Use |
|---|---|
| Is a module on (stage4, chat, videoCall, …)? Stage 3 has no switch: it is always on | `useFeature('stage4')` |
| How to render one field | `useField('registration.personal.middleName')` → `FieldView` |
| One Stage 3 (Delivery Details) input | `useDeliveryField(DELIVERY_FIELD_ID.…)` → `FieldView` ([ADR-0009](docs/adr/0009-stage3-delivery-form-config.md)) |
| Stage 3 birth weight limits (admin only, grams; `{}` = none) | `useBirthWeightBounds()` → pass as `validateDelivery` `context.birthWeightBounds` |
| Hide, mark required, disable a field | `<ConfigField path="…">{(field) => …}</ConfigField>` |
| Ranges for a Stage 1/2 card | `useRangeTable(stage)`, passed to clinical-rules where a profile id goes |
| Alert thresholds for a Stage 1/2 card | `useAlertTable(stage)`, passed to `getAlertCode` as its source |
| Risk numbers | `useRiskScore()`, passed to `computeVisitRisk` |
| Text rules for a form (required, length, input type, pattern) | `textRule(field, t)` / `textRules({ name: field, … }, t)` in the RHF zod schema |
| A form must not change while open | wrap the screen in `<PinnedConfig>` |

- **Field paths are typed** (`FieldPath`): `screen.field`, or `screen.section.field`. A typo fails to compile.
- **Labels:** show `field.labelOverride ?? t(yourKey)`. The server label overrides one language (an `en-IN` screen falls back to the `en` label); the translation is the default, also for a blank server label.
- **Options:** `field.options` lists the enabled ones only. A saved value whose option was later disabled must still display.
- **Numbers:** `field.validation` carries text rules only. Numbers come from `field.range` and the clinical tables, never from the document.
- **Navigation:** screens behind a module switch are left out in `src/navigation/` with `useFeature`. Features don't re-check module switches.

### 2a. Wiring a form screen (Setup, Registration, Visit Details): one hook

The lower-level helpers above stay available, but a form screen needs only `useScreenConfig`. It pins the config when the screen opens, so a new version can't change a form that is already open. Example: `features/auth/screens/SetupScreen.tsx`.

```tsx
const cfg = useScreenConfig('setup');                                     // 1. once per screen ({ mode: 'edit' } when editing a saved record)
const schema = useMemo(() => cfg.schema(createSetupFormSchema(t)), [cfg, t]); // 2. wrap your own zod schema
const location = cfg.props('location', 'setup.location');                 // 3. per field: label, required, editable, options

{cfg.show('location') && (
  <>
    <Text>{location.label}</Text>
    <AppTextField … />
  </>
)}
```

| Call | Does |
|---|---|
| `cfg.show(field)` | Whether to draw the field. |
| `cfg.props(field, labelKey)` | `label` (server label, else your translation), `required` (the * mark), `editable` (false only in edit mode on a locked field), `options` (the enabled ones). |
| `cfg.schema(base, names?)` | A hidden field is not checked. Config decides whether a shown field may be left blank, and adds its text rules (the server's, else the fallback's). Your own rules still check anything typed, with your messages. Form names match the config key (`firstName` ↔ `personal.firstName`); pass `names` only when they differ (Address: `{ village: 'address.villageTownCity' }`). |
| `cfg.field(field)` | The raw `FieldView`, for anything else. |

- **Field names are typed per screen.** `cfg.show('locaton')` or a Registration field on Setup fails to compile.
- **Two kinds of rules.** *Configurable* rules (the matrix's "Configurability types allowed": lengths, character set, pattern, mandatory) live in config: the server's, else the fallback's. *Fixed* rules that are the same everywhere and that the admin never sets (first letter capital, digits only in a phone number, no `:` in village) live in code: input formatting in the field component (`autoCapitalize`, an `onChangeText` formatter), checks in your schema. Config has no key for them, so the server neither sends nor removes them: they apply with or without a server document.
- **Configurable rules live in config, not in your schema.** Lengths, character sets and patterns that the matrix makes configurable come from config: the server's, else the fallback's (`default.json`, with per-country values from the client profile, pinned by a test). Your schema keeps only what can never be configured (the state → district cascade, DOB ↔ age, no `:` in village because it is stored as `District:Village`). A rule left in your schema still runs, so the server could not loosen it.
- **Phone numbers:** one rule per deployment, `phoneRuleOf(config)` / `usePhoneRule()` (`callingCode`, `minLength`, `maxLength`, `isPhoneNumber`). It is the Registration mobile-number rule: the server's, else the client profile's. Forgot Password uses it; never read `clientConfig.phone` for a rule.
- **Required comes from config.** The fallback keeps the Android mandatory flags. If the server makes a field optional, your own "required" error for that field is dropped when it is blank, so the `*` and Save always agree. Keep your required checks and their messages: they show whenever config says mandatory.
- **Write the schema with checks (`superRefine`), not transforms, and no async rules.** When only a hidden or blank-optional field failed your schema, the values pass as entered. An object-level `superRefine` is fine: its errors are matched by `path`.
- **Give every field a default value (`''`, `[]`).** A missing or `null` value is a type error, and a type error is never dropped (zod would skip your object-level rules after it).
- **Editing a saved record: pass `{ mode: 'edit' }`.** A field the server locked becomes read-only and is not checked, so an old value can never block Save.
- **Don't spread `cfg.props()` onto a control.** Pass `label`, `required` and `editable` by name; a picker field keeps its own read-only behaviour.
- **Only some fields can be hidden.** On form screens the server may hide only `HIDEABLE_FIELDS` (`@ezazi/schemas`); anything else stays shown, so `cfg.show()` is always true for it. A field is mandatory only while it is shown. Some fields can't be made optional either: `LOCKED_MANDATORY_FIELDS` (Phase 1 sheet, "Locked mandatory"); the app makes them mandatory again.
- **A hidden field keeps its stored value** when a saved record is edited. Don't clear it.
- **Labour screens don't use this hook.** Stage 3 (the delivery form) is wired through `useDeliveryField`, one input at a time, inside `<PinnedConfig>` (ADR-0009); conditions and required-for-live-birth stay in `@ezazi/clinical-rules`. Stage 1, Stage 2, Stage 4 and the End Stage dialogs will get config in the card builder, once. That is not built yet; until then they use the clinical tables (§4).
- **Test:** `setConfigForTests({ screens: { setup: { fields: [{ key: 'location', isEnabled: false }] } } })` from `@/core/config/published/testing`, and `resetConfigForTests()` in `beforeEach`. Keep the fallback test, which shows the screen is unchanged with no server.

## 3. Non-negotiables

- **No fallback on a config read.** `useFeature(x) ?? true` and `field.visible || false` are refused by eslint. The fallback document already answers.
- **No clinical number in a screen or in the config document.** Numbers come from `@ezazi/clinical-rules` through the three layers (§4). `runtime/default.json` carries none of the numbers the package owns (a test enforces it).
- **Every form that reads config is wrapped in `<PinnedConfig>`.** A new version never changes fields while the nurse is typing.
- **Never call the endpoint from anywhere but `core/api/config.api.ts`.** eslint refuses the path elsewhere. *(Moved there in the 2026-12-18 `development_master` merge: every axios client in this app is made by `createAppApiClient` in `core/api`, as the sync endpoints are.)*
- **Never `setState` on the config store from outside `runtime/configStore.ts`.**
- **Every field and section on a clinical screen is locked** (interim, until the clinical team names the core fields): Stage 1, Stage 2, End Stage 1 and 2, Stage 3, Stage 4, End Stage 4. Config can't hide a field or a section, or disable an option; such a flag is ignored (the field stays as the app has it, logged `dropped`) and the rest of the document is used. On Stage 3 the inputs Android requires are also locked mandatory (`LOCKED_MANDATORY_FIELDS`, ADR-0009).

## 4. Clinical numbers: three layers

Per field and per bound, highest wins ([ADR-0004](docs/adr/0004-clinical-numbers-in-three-layers.md)):

| Layer | Source | Today |
|---|---|---|
| 3. Admin config | the server document (cached in `config.db`) | **received, not applied** |
| 2. Client profile | `RANGE_PROFILES`, `ALERT_PROFILES`, `RISK_PROFILES` in `@ezazi/clinical-rules` | empty = Android |
| 1. Android base | `BASE_RANGES`, `ALERT_THRESHOLDS`, `RISK_SCORE` | as Android |

- **Layer 3 is off** while `APPLY_CLINICAL_OVERRIDES` (`runtime/fallback.ts`) is `false`. A server value that differs from layers 1–2 is logged `notApplied` / `awaitingClinicalSignOff`. A value equal to layers 1–2 is not an override and logs nothing.
- **Turning layer 3 on is a clinical change.** First close the checklist in [ADR-0004](docs/adr/0004-clinical-numbers-in-three-layers.md) (Consequences: outer limits, alert bands, risk limits, core fields, activation and rollback, wiring), then record here who signed it off (role), the date, and the limits used. Then change the constant in its own commit.
- **Guardrails** (in the package, tested): ranges inside outer limits, sent with the package's unit and decimals; one range sent from two places must match; alert numbers only for bounds Android has, inside the stage's input range, bounds not crossed, a strict bound never on the range's edge; risk numbers ≥ 0, cut-offs in order. A bad value drops only itself.
- **The admin panel should send only intended changes.** A full document that repeats the Android numbers overrides a client profile back to Android once layer 3 is on.
- **A new clinical number goes into clinical-rules first** (base value, then profile type). Until then a server value for it is `notApplied` (`noPackageRange` / `alertInCode`).
- **Records keep their values:** a card's alert codes are saved when it is saved. `Visit Risk` is recomputed on every save, from the saved codes and the risk numbers in use at that moment.

## 5. Background and headless code

- Services (`core/services/**`) and `index.js` read config with `await loadConfigSnapshot()` from `@/core/config/published/runtime/loader`. Never the hooks: eslint refuses them there.
- The data layer (`core/db`, `core/api`, a feature's `data/`) never imports the runtime: it takes the tables it needs from its caller.
- `loadConfigSnapshot` reads the cache once per JS runtime and never fetches. In the app process it returns what the screens see.

## 6. When the app fetches

| Trigger | Where |
|---|---|
| App start: cache first, then the server | `auth.store.bootstrap` → `startConfigSync()` |
| First launch (device not yet set up): Setup waits for it | `auth.store.bootstrap` → `ensureServerConfig()`: ready once a server config is in use or the server answered (even a rejected document or "nothing published"); offline, timeout, 5xx or `FIRST_CONFIG_WAIT_MS` (20 s) → Splash's Retry dialog. Skips the backoff. Never once the device has been set up. |
| After login | `auth.store.setAuthenticated` → `refreshConfig()` |
| Back to the foreground, last answer 2 h or older (HLD §12.3) | AppState listener in `startConfigSync` |
| After each sync pull, once the sync engine exists | to call `refreshConfig()` from `core/session` (core/db may not import the runtime) |

- **One request at a time.** A second trigger joins the first.
- **Backoff after failures:** 1 min, then 5 min, then 30 min.
- **No loading overlay:** the config client is not tracked by the API-activity overlay.
- **Not built, or different from the HLD (recorded in ADR-0001):** push, a 5-minute TTL, per-program/role/user scope, rollout %, kill switch, A/B (§15.5); a connectivity, timer or manual trigger and the seconds-long backoff (§12.3); the `/api/v1` prefix (open); Sentry.

## 7. Storage: `config.db`

Full rules: [DB_CONVENTIONS §10](DB_CONVENTIONS.md) and [ADR-0003](docs/adr/0003-config-cache-in-config-db.md).

- **One row** (`config_document`, scope `''`): the raw JSON, its byte length and sha256, the range profile, the config server URL, the versions, the fetch time. Written in one statement.
- **Applied before saved:** if saving fails, the new config still runs from memory until the next start.
- **Not saved over 1 MiB** (the response itself is refused over 1 MiB and logged over 256 KiB).
- **Only the same build profile and config server:** a cached document from another one is cleared, never used.
- **Kept at logout.** Reset app must delete it with `deleteConfigDb()` (Reset app is on another branch; agreed for the merge).
- **Never deleted for a busy, locked, I/O, disk-full, read-only or cannot-open error**, only for a corrupt file or a failed migration, at most once per run.
- **Re-checked on every start**, so a new app version's fallback and rules apply to an old cached document. A cached document this version rejects is **kept, unused**, until the next server answer replaces it.

## 8. Adding something configurable

1. **Add it to the contract** in `packages/schemas/src/publishedConfig/schema.ts` if it uses a new property, and its path to `FIELD_PATHS` in `paths.ts` if it is a new field. Run `npm run export:json-schema -w @ezazi/schemas` (a test fails until you do). A clinical number in the example is sent with its `unit` and `decimals`.
2. **Add it to both documents:**
   - the fallback `apps/mobile/src/core/config/published/runtime/default.json`, with no label and no clinical number, in validated form (a test checks `publishedConfigSchema.parse` changes nothing, for every client). Give it the value the admin panel ships as its default, so a fallback looks like a fresh server config. A per-country value goes in the shared client profile (`@ezazi/config`, `src/clients/`, ADR-0006) and `withClientValues` (`runtime/fallback.ts`), never in the file.
   - the example `packages/schemas/examples/publishedConfig.example.json`, with an English label
3. **Clinical numbers:** add them to `@ezazi/clinical-rules` first (§4).
4. **Fields on a clinical screen are locked** until the clinical team names the core ones.
5. Run the checks in §9.

## 9. Testing

- **Packages:** in `packages/schemas`, `packages/services` and `packages/clinical-rules`: `npx tsc --noEmit && npx eslint "src/**/*.ts" && npx vitest run`.
- **Mobile:** `npx tsc --noEmit && npx eslint "src/**/*.{ts,tsx}" App.tsx && node --test eslint-rules.test.cjs && npx jest`.
- **No test reaches the config server:** `jest.setup.js` answers "offline". A test that needs server answers mocks `@/core/api/config.api` itself. Storage tests run on sql.js with the real `drizzle-configdb/` migrations.
- **On a device:** debug-level timing lines (`[PublishedConfig] … in N ms`) show the fallback, cache read and checks. Budgets ([ADR-0005](docs/adr/0005-config-start-up-budget.md)): fallback ≤ 15 ms (measured 5 ms on the 8.7" tablet), cached config applied ≤ 300 ms (measured ~185 ms). A production build (`APP_ENV` production) refuses a config server that is not `https://`, and Android release builds block plain `http` anyway.

## 10. What eslint covers, and what it doesn't

**eslint:**
- features and navigation can't import the runtime
- services and the data layer can't import the hooks
- only `core/api/config.api.ts` names the endpoint
- no `??` / `||` fallback directly on `useFeature` / `useField`
- `@ezazi/schemas` is zod-only in practice: eslint refuses clinical-rules, services, UI, native, network and Node imports; `@ezazi/services` imports no UI, native, network or Node; neither imports `@ezazi/types` or `@ezazi/config` (tested in `eslint-rules.test.cjs`)

**Still on you:**
- wrapping forms in `<PinnedConfig>`
- rendering every configurable field through `<ConfigField>` or `useField`
- using `labelOverride`
- adding clinical numbers to clinical-rules before relying on them
- keeping `config.db` code inside `runtime/storage/`
