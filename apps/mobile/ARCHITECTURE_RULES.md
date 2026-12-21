# Architecture Rules — `@ezazi/mobile` (eZAZI / eLCG FHW App)

> **Read this when:** changing dependencies or versions, bumping the Expo SDK, adding a native module, or deciding what the stack may contain. Folder/import questions → run `npm run lint`, not this doc. Always-loaded summary: [`CLAUDE.md`](CLAUDE.md).
>
> **Binding rule book for the mobile app's stack.** Governs the **`apps/mobile`** workspace of the `ezazi-monorepo`. Decisions are **LOCKED** — do not re-litigate them or propose already-rejected alternatives (§9). The sync engine is **ours to hand-roll**. Its module was removed on 2026-12-02 and is being rebuilt — design and implementation both — to [`.notes/SYNC_PLAN.md`](.notes/SYNC_PLAN.md), which is local-only. The single-seam rule in §4 is what survives that rebuild unchanged; §10 has the status.
>
> **Companions:** [`MOBILE_STACK.md`](MOBILE_STACK.md) (structure & remaining build-out) · monorepo overview: [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md).
> **Last reviewed:** 2026-09-10 · **Revisit at:** the next Expo SDK bump.
>
> **Repo status: migration COMPLETE — `apps/mobile` runs on Expo SDK 57.** The SDK 51→57 / New-Architecture / WatermelonDB→Drizzle migration landed 2026-09-10 (**RN 0.86.3 · React 19.2.3 · New Arch · React Navigation v7 · zod v4 · zustand v5 · expo-sqlite + Drizzle**), typecheck-green across all workspaces and **validated running on a physical device**. The versions below are the **live state for what is installed**. Rows for not-yet-installed packages are the pin to use when they land — today LiveKit, `socket.io-client`, `@react-native-firebase/*`, `react-native-reanimated`, `expo-notifications` and `expo-background-task` are not in `apps/mobile/package.json` (§10 remaining build-out).

## 🔒 Scope — all changes happen inside `apps/mobile/`

<!-- Superseded 2026-10-15 (Kaveri): adds `@ezazi/clinical-rules`, the new shared clinical rules package (commit 3083a9e), so mobile and web use one copy of the rules. Original text kept for reference:
**Every change for the FHW mobile app is made within the `apps/mobile/` workspace.** Do not modify other workspaces (`apps/web`) as part of mobile work. The shared `packages/*` (`@ezazi/api-client`, `@ezazi/config`, `@ezazi/types`) are consumed by the mobile app but **owned cross-app** — they also affect the web app, so change them only deliberately and in coordination, never as an incidental side effect of a mobile task. When in doubt, keep the change local to `apps/mobile/`.
-->
**Every change for the FHW mobile app is made within the `apps/mobile/` workspace.** Do not modify other workspaces (`apps/web`) as part of mobile work. The shared `packages/*` (`@ezazi/api-client`, `@ezazi/clinical-rules`, `@ezazi/config`, `@ezazi/schemas`, `@ezazi/services`, `@ezazi/types`) are consumed by the mobile app but **owned cross-app** — they also affect the web app, so change them only deliberately and in coordination, never as an incidental side effect of a mobile task. When in doubt, keep the change local to `apps/mobile/`.

## 0. Verify on session start (rule)

Before dependency/architecture work in `apps/mobile`:
- Read `apps/mobile/package.json` and compare against §3.
- In `apps/mobile`: `npx tsc --noEmit`, `npx eslint "src/**/*.{ts,tsx}" App.tsx`, `npx jest`. Do **not** verify mobile with the unfiltered root `npm run typecheck`/`test` — they are known-red on `apps/web` and `@ezazi/config` and are not mobile's to fix (`CLAUDE.md:11`). CI filters to the mobile workspace (`.github/workflows/mobile-ci.yml`). In `apps/mobile`: `npx expo install --fix` and `npx expo-doctor`.
- Flag any **forbidden** package (§9 — WatermelonDB, Redux, Realm, PowerSync). *(WatermelonDB was fully removed in the SDK 57 migration — it must not come back.)*
<!-- Superseded 2026-10-15 (Kaveri): adds `@ezazi/clinical-rules`, the new shared clinical rules package (commit 3083a9e), so mobile and web use one copy of the rules. Original text kept for reference:
- Shared code comes from workspace packages `@ezazi/api-client`, `@ezazi/config`, `@ezazi/types` — don't re-implement them app-locally.
-->
- Shared code comes from workspace packages `@ezazi/api-client`, `@ezazi/clinical-rules`, `@ezazi/config`, `@ezazi/types` — don't re-implement them app-locally.

---

## 1. Platform target (non-negotiable)

| Concern | Target | Rule |
|---|---|---|
| Expo SDK | **57** | Pin `expo@^57` (≥ **57.0.17** — earlier 57.x has a Hermes V1 memory/startup regression that hits reanimated); align with `npx expo install --fix`. |
| React Native | **0.86** | Ships with SDK 57; never install directly. |
| React | **19.2** | Ships with SDK 57. |
| Architecture | **New Architecture** (Fabric + TurboModules + Bridgeless) | Mandatory from SDK 55+. Every native module must be New-Arch compatible (§5). |
| Node | **20 (min 20.19.4)** | Monorepo pins `engines.node: ">=20 <21"`; Node 20.19.4+ satisfies SDK 57. ⚠️ **SDK 58 / RN 0.87 will require Node 22** — a known future bump; the monorepo `engines` cap will need lifting then. |
| Language | **TypeScript strict** | `strict: true` (extends `tsconfig.base.json`). Held at **5.9** via `expo.install.exclude` — the TS 6 major is deferred. |
| Runtime app | **Custom dev client (EAS)** — not Expo Go | LiveKit / Firebase / SQLite are native. |
| Package manager | **npm workspaces** (`npm@10.8.2`) + **Turborepo** | Root lockfile; run tasks via `turbo`. |

## 2. Related files & env

| File | Role |
|---|---|
| **root** `package.json` | Workspaces (`apps/*`, `packages/*`), `engines.node`, turbo scripts |
| **root** `turbo.json` | Task graph (build/lint/typecheck/test) |
| **root** `tsconfig.base.json` | Shared TS config all workspaces extend |
| `apps/mobile/app.config.js` | Dynamic Expo config; per-client branding via `EXPO_PUBLIC_CLIENT_ID` (§7) |
| `apps/mobile/eas.json` | EAS Build profiles (dev/preview/prod) |
| `apps/mobile/package.json` | Mobile deps (§3) + workspace deps on `@ezazi/*` |
| `apps/mobile/{babel,metro,jest}.config.js` | Bundler/test config — **required for Drizzle:** `metro.config.js` pushes `sql` onto `resolver.sourceExts`; `babel.config.js` runs `['inline-import', { extensions: ['.sql'] }]` (and must stay **before** `react-native-worklets/plugin` when that is added) so bundled `.sql` migrations resolve. Missing either = an empty DB in a release build. |
| `apps/mobile/drizzle/` | **Generated** migrations (`drizzle-kit generate`) + `migrations.js` — committed, applied on-device |
| `apps/mobile/drizzle-configdb/` · `drizzle.configdb.ts` | **Generated** migrations of `config.db`, the published-config cache (its own journal, `drizzle-kit generate --config drizzle.configdb.ts`), applied at app start by `ensureConfigDb()` (ADR-0003) |
| `apps/mobile/.env` | `EXPO_PUBLIC_*` config (no secrets) |
<!-- 2026-11-06 Kaveri: the foreground-service runner is gone.
| `apps/mobile/index.js` | App entry. Registers the monitor's foreground-service runner and the **one** app-wide notify-kit `onBackgroundEvent` handler — both must run at boot, outside the component tree, so the OS can re-invoke them after killing the process (§11). |
-->
| `apps/mobile/index.js` | App entry. Registers the `CardScan` headless task (run by `modules/card-alarm`'s service after every wake-up) and the **one** app-wide notify-kit `onBackgroundEvent` handler — both at boot, outside the component tree, so they work with the app closed (§11). |

<!-- Superseded 2026-10-15 (Kaveri): adds `@ezazi/clinical-rules`, the new shared clinical rules package (commit 3083a9e), so mobile and web use one copy of the rules. Original text kept for reference:
**Shared packages (consumed by mobile *and* the web app):** `@ezazi/api-client` (HTTP client + `ApiResult` + endpoints), `@ezazi/config` (multi-tenant client registry + env contracts), `@ezazi/types` (domain types).
-->
**Shared packages (consumed by mobile *and* the web app):** `@ezazi/api-client` (HTTP client + `ApiResult` + endpoints), `@ezazi/clinical-rules` (pure clinical rules: card schedule, partogram fields, validation ranges — no DB, no uuids, no clock; see its README), `@ezazi/config` (multi-tenant client registry + env contracts), `@ezazi/schemas` (zod contracts shared with the backend: the published-config document), `@ezazi/services` (pure business logic: `resolveConfig`), `@ezazi/types` (domain types).

<!-- Superseded 2026-12-01: module switches now come from the published config, not FEATURE_FLAG_* env vars (CONFIG_CONVENTIONS). Original text kept for reference:
**Env vars (`EXPO_PUBLIC_*`)** — gate every API/service call: `AUTH_GATEWAY_URL`, `PORTAL_URL`, `WEBRTC_URL`, `CONFIG_URL`, `CLIENT_ID`, `APP_ENV`, `DEFAULT_COUNTRY/LOCALE/CALENDAR`, `FEATURE_FLAG_*` (presentational only — §7), `SENTRY_DSN`.
-->
**Env vars (`EXPO_PUBLIC_*`)** — gate every API/service call: `AUTH_GATEWAY_URL`, `PORTAL_URL`, `WEBRTC_URL`, `CONFIG_URL`, `CLIENT_ID`, `APP_ENV`, `DEFAULT_COUNTRY/LOCALE/CALENDAR`, `SENTRY_DSN`. Module switches (Stage 4, chat, video call, …; Stage 3 is always on) are not env vars: they come from the published config (`useFeature`, [`CONFIG_CONVENTIONS.md`](CONFIG_CONVENTIONS.md)).

## 3. Version manifest

Pins live in `apps/mobile/package.json`. **Two classes — do not confuse them.** Every runtime dependency in `package.json` belongs to exactly one of them. *(Re-checked 2026-12-02: the four rows this paragraph listed as missing — `expo-file-system` `~57.0.6`, `fflate` `^0.8.3`, `@streamparser/json` `^0.0.26` and `expo-drizzle-studio-plugin` `^0.2.1` — are all installed now.)* **`fflate` and `@streamparser/json` look unused after the 2026-12-02 sync deletion. Leave them installed** — the streaming zip reader is rebuilt on both, and removing then re-adding them costs a native rebuild for nothing. If you add a dep and it appears in neither list, its bump policy (§8) is undefined — add the row in the same commit.

### (A) Independently pinned
| Package | Pin | Role |
|---|---|---|
| `drizzle-orm` | `^0.45.2` | ORM + `useLiveQuery` reactivity. Pre-1.0 — bump only per §8. |
| `@livekit/react-native` · `-webrtc` · `livekit-client` · `-expo-plugin` · `@config-plugins/react-native-webrtc` | `^2.12` / `144.1.2` / `^2.22` / `^1.0.2` / latest | Video; **two** config plugins; dev client. |
| `socket.io-client` | `^4.8.3` | Chat/signaling (`transports:['websocket']`). |
| `@react-native-firebase/{app,messaging,database,remote-config,crashlytics}` | `26.4.0` | Push + RTDB + Remote Config + Crashlytics (New-Arch; modular API). |
| `@react-navigation/{native,native-stack,bottom-tabs}` | `^7.x` | Navigation. |
| `zustand` | `^5.0.0` | Session/UI state. |
| `@tanstack/react-query` | `^5.0.0` | **Optional** — online-only reads not persisted to the DB. |
| `react-hook-form` · `zod` · `@hookform/resolvers` | `^7.87` · `^4.5` · `^5.9` | Forms. **RHF not v8; zod v4 not v3; resolvers ≥ 5.2.1.** |
| `i18next` · `react-i18next` · `intl-pluralrules` | `^23.15` · `^15.0` · `^2.0.1` | i18n. `intl-pluralrules` is a **required polyfill** — Hermes ships no `Intl.PluralRules`; dropping it breaks i18next at runtime. |
| `dayjs` · `nepali-date-converter` | `^1.11` · `^3.4` | Calendar: AD + Nepali BS. Which one a client uses is a per-client config choice (§7); both ship in every build. |
| `axios` | `^1.7` | Transport under `@ezazi/api-client`, which owns the client factory + interceptors. Direct use in mobile is deliberately limited to the raw refresh POST in `services/api/client.ts` (must bypass the interceptor to avoid recursing on 401) and type-only imports. **Build new API surface on `@ezazi/api-client`, not raw axios.** |
| `@expo-google-fonts/lato` | `0.4.1` | The Lato webfont package. Pinned EXACT, and deliberately not (B) — it is not an Expo SDK module, so `npx expo install` does not manage its version. `App.tsx` gates the splash on `useFonts` until it loads, because `core/ui/Text.tsx` assumes the family is registered. |
| `@expo-google-fonts/dm-sans` | `0.4.2` | The DM Sans webfont package, for the Search Patient tab labels only (`DMSans_500Medium`, set by an explicit `fontFamily`). Pinned EXACT and not (B), for the same reason as Lato. `App.tsx` loads it in the same `useFonts` call. |
<!-- 2026-11-06 Kaveri: notify-kit no longer runs the monitor (card-alarm redesign).
| `react-native-notify-kit` | `^10.8.0` | Background services (§11): Android foreground service, AlarmManager-backed trigger notifications, notification channels. Used by `core/services/monitor` and `core/services/batteryGuard`. **Android-only; New-Arch-only** (passes the §5 gate). Config plugin in `app.config.js` (`foregroundService.types: ['dataSync']`). Single-maintainer risk — see §10. |
-->
| `react-native-notify-kit` | `^10.8.0` | Notifications and channels (new-card alert, low-battery warnings). No longer the wake-up of any background service: its trigger delivery has no keep-alive while JS runs (§11 rule 4); that is the local module `modules/card-alarm` (Expo Modules API, Kotlin, New-Arch by construction). **Android-only; New-Arch-only** (passes the §5 gate). Config plugin in `app.config.js`, no foreground service. Single-maintainer risk — see §10. |

### (B) SDK-managed — install via `npx expo install`, NEVER hardcode
`expo-sqlite`, `@react-native-async-storage/async-storage`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler`, `expo-secure-store`, `expo-local-authentication`, `expo-localization`, `expo-file-system` — and **not installed yet** (pin policy only, for when the §10 build-out lands): `react-native-reanimated`, `expo-notifications`, `expo-background-task`, `expo-status-bar`, `expo-constants`, `expo-linking`, `expo-splash-screen`, `expo-asset`, `react-native-svg`, `expo-crypto`, `expo-font`.

Also SDK-managed (added 2026-10-05 with the low-battery alert, §11): `expo-battery` — battery level + plug state for `core/services/batteryGuard`.

Also SDK-managed (added 2026-10-23 for the observation capture screen): `react-native-pager-view` 8.0.2, the version Expo SDK 57 bundles — swipe between the capture screen's tabs (Figma swipe rule). New Architecture only, so it passes the §5 gate. Added ahead of the capture screen, which is not built yet.

Two more arrived on 2026-10-12 and are listed in (B) above: `expo-crypto` (`randomUUID()`, reached only through `core/db/uuid.ts`) and `expo-font` (required by `@expo-google-fonts/lato`; keep the direct entry rather than relying on `expo` hoisting it).

Added 2026-11-24 with the patient-registration UI: `expo-linear-gradient` — the footer button's left-to-right fill, reached only through `features/patient/components/PatientRegistrationButton`. New-Arch clear (reactnative.directory `newArchitecture: true`); SDK 57 pins `~57.0.1`. **Needs `npx expo prebuild --clean -p android` before it runs on a device.**

Also added 2026-11-24: `expo-image-picker` — what `core/ui/PhotoSourceDialog`'s Camera and Gallery rows launch. New-Arch clear (`newArchitecture: true`), installed at `~57.0.22`. Installed **early, with the gradient**, so one `prebuild --clean` covers both rather than two trips through RUNBOOK's two-phase `D:` → `X:` dance. Shipped: `src/core/services/photo/` provides `capturePhoto(source, patientUuid)` (`photo.ts:41`, exported from `index.ts:10`) and `deletePatientPhoto`, with its own README and tests.

Added 2026-12-13 with Pregnancy Details: `@react-native-community/datetimepicker` — the 24-hour time picker, reached only through `features/pregnancy-details/components/PregnancyDetailsTimeField`. New-Arch clear (ships a `codegenConfig`, `RNDateTimePickerCGen`). SDK 57 pins `9.1.0`. Its config plugin is in `app.config.js` `plugins` with no options (it only sets Android dialog colours). **Needs `npx expo prebuild --clean -p android` before it runs on a device.**

Added 2026-12-13 for Reset app's offline check: `expo-network` — `getNetworkStateAsync()`, reached only through `core/sync/networkConnectivityManager.ts`. First-party Expo SDK module, installed at `~57.0.3`. **Needs `npx expo prebuild --clean -p android` before it runs on a device.**

Added 2026-12-16 for audit B1 and B6 (Arpan, 2026-12-15): a local Expo module, `modules/ezazi-native` — Kotlin, Android only, no new package. Expo autolinking scans `apps/mobile/modules/` by default, so `prebuild --clean` keeps it. `downloadFile` streams the first-sync zip with the legacy's 600 s waits (`ApiClient.java:39-41`), reached only through `core/api/syncArchive.api.ts`; where the module is missing (iOS) that file falls back to `File.downloadFileAsync`. `endProcess` will end the process after Reset app's wipe (`HomeActivity.java:2116`); nothing calls it yet. Mocked in `jest.setup.js`. **Needs `npx expo prebuild --clean -p android` before it runs on a device.**

### (C) Tooling — must be installed
`typescript`, `eslint`, `@typescript-eslint/*`, `eslint-plugin-react(-hooks)`, **`eslint-plugin-boundaries`** (feature isolation), `prettier`, `jest`, `jest-expo`, `@testing-library/react-native`, `drizzle-kit`, `babel-plugin-inline-import`, `@react-native-community/cli`, `turbo` (root).

## 4. Component decisions (why + benefit)

- **Offline DB → `expo-sqlite` + `drizzle-orm` (NOT WatermelonDB).** WMDB 0.28 is unmaintained with **no New-Architecture support** — cannot run on SDK 57. expo-sqlite is first-party/New-Arch; Drizzle adds typed queries + `useLiveQuery`. *Mobile-only* (the web app talks to the API directly).
- **Sync → single-seam engine, hand-rolled and owned by us.** Locked: one module (`apps/mobile/src/core/sync`) owns EMR-Middleware pull/push; features never call sync endpoints directly. Semantics: UUID-keyed, `sync` dirty-flag, delta-by-timestamp+location. The delta cursor is **`tbl_app_state.last_successful_pull_time`** — in the database, not in device preferences, so it commits in the same transaction as the rows it describes. **The path moved from `src/core/db/sync` to `src/core/sync` on 2026-12-02** (Arpan) — syncing uses the database, it is not part of it. Only the path moved; everything the rule locks is unchanged. `.eslintrc.cjs` carries the boundary as a `core-sync` element, including the one that stops a screen importing the engine. **Status: the module was removed 2026-12-02 and is being rebuilt** — see §10 and [`.notes/SYNC_PLAN.md`](.notes/SYNC_PLAN.md).
- **HTTP → `@ezazi/api-client` (shared package).** axios client + interceptors + `ApiResult`, shared with the web app so both hit the gateway/portal identically.
- **State → `zustand`.** Lightest session/UI state; not Redux (server-cache model conflicts with local-DB-first).
- **Server cache → `@tanstack/react-query` (optional).** Online-only non-persisted reads.
- **Forms → `react-hook-form` + `zod`.** Heavy multi-step clinical forms.
- **Navigation → React Navigation v7.** Imperative model fits the screen-by-screen port. ⚠️ In v7 **`navigate()` behaves like `push()`** — it stacks duplicate screens in sync/queue-driven flows. Use `popTo()` / `getId()` (or the `navigateDeprecated()` bridge) when you mean "return to an existing screen." Custom themes need a `fonts` key.
- **Video → LiveKit; Chat → socket.io; Push/Firebase → @react-native-firebase v26** (modular API; `setBackgroundMessageHandler` for silent-push sync; `expo-notifications` is presentation-only). **Background sync → `expo-background-task`** (best-effort tier; backbone is foreground/on-write + FCM push). *(Not chosen yet, 2026-12-09: the periodic sync's mechanism is open. [`.notes/SYNC_PLAN.md`](.notes/SYNC_PLAN.md) 12.3 weighs the notify-kit alarm chain against `expo-background-task`. Parked 2026-12-09 — Arpan: "park it. we'll take this decision later on.")*

## 5. Adding a native dependency — the New-Arch gate (standing rule)

Before adding/bumping any native package: (1) check **reactnative.directory** for New-Arch support; (2) confirm the **specific version** that added it and pin at/above; (3) `npx expo-doctor`; (4) **if not New-Arch compatible, do not add it.** Pure-JS packages are exempt. After any native change, regenerate native code (`npx expo prebuild --clean -p android`) — `android/` is a disposable CNG artifact, never hand-edited (persistent native config goes through `app.config.js` plugins / `expo-build-properties`; native code we write goes in a local Expo module under `apps/mobile/modules/`, which autolinking picks up and prebuild keeps, never in `android/`). (notify-kit is New-Arch-only, so it *passes* this gate — its open question in §10 is maintainer risk, a different axis.)

## 6. Data / schema & DB conventions (carried from Android)

> **Writing anything under `src/core/db`, or calling it? Read [`DB_CONVENTIONS.md`](DB_CONVENTIONS.md) first.**
> It covers the rules no tool enforces — repository signatures, transactions, the `sync` flag, what
> must never be overwritten, and what already exists so you do not rebuild it. eslint checks import
> boundaries, which is placement, not correctness.

- **`uuid` is the primary key** in each clinical table (Java-UUID / RFC-4122; generate with `expo-crypto` `randomUUID()`). Exceptions: `tbl_location` keys on `locationuuid`; `tbl_user_credentials` uses a synthetic auto-increment PK.
- **Keep `sync` and `voided` columns, stored as `integer`, never `text` — and mirror the API's own types.** `voided` is `integer(...)` exposed as a **number** (0/1), because the wire sends a JSON number; `sync` is `integer(..., { mode: 'boolean' })` exposed as a **boolean**, because the server's `sync` is a JSON boolean. Both are INTEGER on disk; the TS shape matches the wire shape, so **neither direction needs a conversion**. Do not "harmonise" the two into one shape — that reintroduces a conversion and diverges from the source. The sync contract constrains the **wire** type, not the column type — `voided` rides the outgoing push body as a **JSON number** (`Ob.java:21-23`, `Encounter.java:35-37` in the legacy app, populated from the local row at `PatientsFrameJson.java:224/248`; confirmed against a live server capture). An integer column serialises to that identically. TEXT is what produced the legacy defects: seven distinct spellings on disk, and an `Integer.parseInt` on the raw column sitting directly on the push path (`ObsDAO.java:368`, uncaught — it aborts the whole push). Both failure classes are structurally impossible in an integer column. Declared `notNull()` with a default on **every** table — a NULL flag is invisible to every dirty predicate. No WMDB `_status`/`_changed` on this stack.
- **`z.guid()`, never `z.uuid()`.** zod v4's `uuid()` **rejects** OpenMRS/Java UUIDs. Every UUID field in every schema uses `z.guid()`. (zod v4 also: issues are on `err.issues`; use `.prefault()` for input-typed defaults.)
- **`openDatabaseSync('localrecords.db', { enableChangeListener: true })` is mandatory** — without it Drizzle's `useLiveQuery` never updates.
- **`useLiveQuery` is component-only.** In the sync engine and in stores use `addDatabaseChangeListener` instead. Known bug: `useLiveQuery` can miss JOINed / `with:` changes — prefer per-table live queries.
- **drizzle-kit: `generate` only — never `migrate` or `push`.** Migrations are generated into `apps/mobile/drizzle/` and applied **on device by the post-auth bootstrap**, never by drizzle-kit.
- **Every table is indexed** on its FK/lookup columns plus the `sync` dirty flag (23 indexes, all in migration `0000`; `0001` only drops `tbl_uuid_dictionary`; `0002` only alters `tbl_app_state`; `0003` only adds eight `tbl_provider` columns — neither adds an index). *(Corrected 2026-12-09: since 2026-12-06, commit `3ad191c`, `drizzle/` holds one migration, `0000_huge_robbie_robertson.sql`, with 22 indexes. `0001` to `0003` are gone.)* The one place they cost you is bulk insert: if the initial data load is slow, drop → insert → recreate inside the same transaction rather than deleting them outright.

### DB lifecycle (locked)

> **"Locked" means the decision is settled, not that the code exists.** This section mixes both. Where they differ it says so inline; check §10 for build status before planning against anything here.

- **The database is created only after authentication.** No session token → it is not created, not opened, not touched. `core/db` therefore exposes a **lazy, memoised, invalidatable** handle: opening at module import time is a bug, because merely *importing* `db` would create `localrecords.db` before the first login. *(Until 2026-12-15 this said "for a logged-out user": logout keeps the database, see Logout below.)* Schema init and the initial data pull are driven from the **Home screen** (matching the native Android flow), via a store — screens may not import `core/db` directly.
- **Schema init and data hydration are separate phases.** Schema (migrations, then the single `tbl_app_state` bookkeeping row) is idempotent and freely retryable. There are no static seeds — `tbl_uuid_dictionary` was the only seeded table and it was removed 2026-10-12; encounter type names live in `core/db/constants/encounter.ts`. **Hydration is resumable, not atomic.** ⚠️ This bullet claimed the opposite until 2026-11-26 — *"Initial hydration is atomic — one transaction, so a failure or an app kill rolls the data back"* — and the shipped import never worked that way. It cannot: reading a zip means awaiting, and the transaction guard rejects an async callback at compile time. The archive reader streams the zip and hands each batch to the pull writer, which opens its own transaction; the pull cursor is committed last, in a transaction of its own; the archive file is deleted only after the reader returns. A crash therefore leaves rows written and the cursor unmoved. The next first sync deletes any zip left on disk, downloads a fresh one from the same cursor, and converges. *(Changed 2026-12-11 — Arpan, Q24: "we are on the same page with this." Until then a crash re-applied the same zip. Built 2026-12-13: steps NET-11 and CYCLE-4, commits `6a11c68` and `fe94b9d`.)* Safety comes from **idempotent upsert-by-uuid plus a cursor that has not moved**, never from rollback — so there is no hydration rollback logic that could leak into incremental sync. The incremental pull has the tighter boundary of the two: one transaction per page, the cursor written inside it and moved only on the last page, each page independent. Both halves are built (2026-12-13: steps PULL-1 to PULL-11, commit `07790fc`) — [`.notes/SYNC_PLAN.md`](.notes/SYNC_PLAN.md) Groups 7 and 9 specify them.
- **Logout keeps the local store. Reset app destroys it.** Two different actions — **Arpan, 2026-11-16: logout follows the legacy exactly.**
  - **Logout** fires a best-effort push and does **not** wait for it, stops background work, and routes to Login. The `logout` action (`core/session/auth.store.ts:162`) calls `syncBackground()` (`core/sync/syncUtils.ts`; built 2026-12-13: step CYCLE-11, commit `fe94b9d`) first, then awaits the server logout, then runs `endSession` (`auth.store.ts:184`), which does the rest: it clears the session, stops background work through the status change, and routes to Login. The push is in the `logout` action, **not** in `endSession`: `endSession` also runs when a token expires, and a token expiry pushes nothing. It fires `syncBackground()` and does not await it, so logout stays instant and works offline. The push still has what it needs after logout: `clearSession` deletes only the session keys, and the credential and the location are setup keys. *(Changed 2026-12-09 — Arpan: "The log out ... will be instant, work offline, and push runs in the background." Until then [`.notes/SYNC_PLAN.md`](.notes/SYNC_PLAN.md) spec 10.3 wired the push into `endSession`. Built 2026-12-15: `.notes/SYNC_BUILD_PLAN.md` step TRIG-8; until then this said "The push half is DECIDED, NOT BUILT".)* Logout deletes **no data**: not the database, not the setup keys in the secure store, not AsyncStorage. *(Corrected 2026-12-09: this said "deletes **nothing**" and "not the Keystore".)* The device stays set up, so Login — never Setup — is where both an in-session logout and a cold start after one must land. This matches `HomeActivity.java:1635-1646` in the legacy, whose logout calls `syncBackground()`, sets two flags, cancels schedulers and starts `LoginActivity`; `SessionManager` has no clear method at all, and the repo's only `editor.clear()` is in `OfflineLogin.java:148`.
  - **Reset app** destroys everything and quits: the database, the Keystore, AsyncStorage, the first-sync zip and the patient photos. *(The zip went back in on 2026-12-13, step NET-13, commit `6a11c68`; the photos on 2026-12-15, step TRIG-24. Until 2026-12-15 this named the first three only.)* It first stops the backbone alarm, the monitor service and the battery guard, and last it ends the process, as the legacy's `clearApplicationUserData` does (`endProcess` in `modules/ezazi-native`, commit `e305057`). *(Until 2026-12-16 it called `BackHandler.exitApp()`, which only moved the app to the back; audit B6, Arpan 2026-12-15.)* Order is forced for the database — wait for any running sync, then push → close the connection → delete **via expo-sqlite's delete API** (never plain filesystem deletion: SQLite leaves `-wal`/`-shm` sidecars, and removing only the `.db` can leave a fresh database picking up a stale WAL) → invalidate the memoised handle. `teardownDb()` implements the last three. Reset app's push waits for a running sync instead of cancelling it (`pushBeforeReset`, `core/sync/syncUtils.ts`). *(Until 2026-12-15 this said "because no sync runs": a sync runs since `6c0d7b1`. Then it said the order starts "cancel in-flight sync" and that nothing cancels a sync yet. Built 2026-12-15: step TRIG-9, the push that waits.)* **Decided 2026-12-09 (Arpan):** before the wipe, Reset app pushes and waits behind a spinner; when the device is offline it shows a dialog and does not reset — "Reset app is when we'll wait for a spinner. When offline, we'll show a dialog." Its details were open questions in `.notes/SYNC_BUILD_PLAN.md` (Q30 to Q36), all answered on 2026-12-11; the steps are Steps 103 to 109 there. *(Built 2026-12-15: steps TRIG-9, TRIG-10, TRIG-14 and TRIG-13. `core/session/resetApp.store.ts` checks the internet first, then pushes the rows and the photos, with no pull. Any failure means no reset. A good push asks "Are you sure", and Yes wipes. Nothing calls the store yet: the menu and its dialogs are parked (Q30). Until then this said "not built yet".)*
  *(There are no staged payload files today: `tbl_app_state.staged_manifest` was their only record and migration `0002` dropped it. If staging returns, its teardown step returns with it.)* *(Corrected 2026-12-09: since 2026-12-06, commit `3ad191c`, `drizzle/` holds one migration, `0000_huge_robbie_robertson.sql`, and it has no `staged_manifest` column. `0002` is gone.)*
  **The consequence to design around:** because logout spares the database, a second provider on the same device does **not** start clean — Reset app is the only thing that gives them a clean device. The pull cursor survives a logout too, so the next login does no first sync.
- **SQLite has a single writer.** Async DB APIs do **not** make writes parallel — concurrent writers serialise at best and throw `SQLITE_BUSY` at worst. "Async" here means "does not block the JS thread", never "concurrent".
- **Rows arriving from the server are written with `sync = true` (clean).** The column default is *dirty*, which is correct for locally-created rows, so pull-apply must set clean **explicitly** — otherwise the push engine re-uploads the entire initial pull. **Rows arriving from the server are written with `sync = true` (clean).** The column default is *dirty* (`.notNull().default(false)`), which is correct for locally-created rows, so pull-apply sets clean **explicitly** — otherwise the push engine re-uploads the entire initial pull. It does not map a wire field at all: no pulled-row interface declares one, and each pull writer hard-codes `SYNC_CLEAN` (`patient.ts:78`, `visit.ts:76`, `encounter.ts:54`, `obs.ts:112`, `location.ts:33`, `provider.ts:61`, `visitAttribute.ts:115`, `:127`). The push reply carries the flag as **`sync`**, and the push-ack writer reads only `sync`: the middleware sends it (Arpan, 2026-12-15: "this is done from middleware. it will always send sync."; the rename from `syncd` was agreed with DevOps). The pull still sends it as **`syncd`** (the 2026-12-02 capture, [`.notes/SYNC_PLAN.md`](.notes/SYNC_PLAN.md) 4.1), on `patientlist`, `visitlist` and `encounterlist` only, so it is absent from six of the nine lists we apply; pull-apply reads it under neither name. *(Corrected 2026-12-16: this said the wire name "is now `sync`" for the pull lists too.)*
- **`tbl_user_credentials` holds the logged-in user's record, written on every successful login** — **Arpan, 2026-11-16**, superseding the old "unused, do not infer a purpose" rule. Five columns, all from the login response, so no extra server call: `username` ← `user.username`, `password` ← **`SHA256(salt + password)`, never the password itself**, `creator_uuid_cred` ← `user.uuid`, `chwname` ← `user.display`, `provider_uuid_cred` ← `provider.uuid`.
- **The logged-in nurse's uuid is read from the keystore, never from that table** — **Arpan, 2026-12-18**. `creatorUuid` is written at login and cleared at logout, so it cannot hold the previous nurse's the way the row can before Home moves it in. One accessor, `readWriterIdentity()` in `core/session/writerIdentity`; eslint refuses `creator_uuid_cred` anywhere but the three files that declare or write the column. The row itself still exists and is still written — emptying the table is deferred (see `.notes/ROADMAP.md`, Parked).

- **One local void, and only one** — **Arpan, 2026-12-18**. A row is never *created* voided (`ObsInput` omits the column), and the server owns voiding; the single exception is the labour capture save, which voids a removed medicine, a stale "No" row and a missed marker the saved data overrides (`obs.markVoided`, called only from `labourRepository.saveCard`). The push carries such a row and a push reply must not un-void it (`savePushResponse.ts`). The server accepts `voided: 1` (confirmed 2026-12-18).
  The legacy does the same at `SetupActivity.java:585-600`, taking its salt from `assets/salt.env` — a file shipped inside the APK, despite the local variable being named `random_salt`. It needed three round trips to assemble the row because the provider uuid came from a separate lookup; our `LoginResponse` carries all of it in one. The hash never leaves the device (`OfflineLogin` is its only reader), so our salt need not match the legacy's value — only stay stable across our own builds.
- **Exception — `config.db`, the published-config cache (decided 2026-12-01, [ADR-0003](docs/adr/0003-config-cache-in-config-db.md)):** a second, separate SQLite file holding no patient or staff data. Unlike `localrecords.db` it is **created before login** (Setup and Login read config), **migrated at app start** (its own `drizzle-configdb/` journal, `ensureConfigDb()`), and **kept at logout**; Reset app must delete it (`deleteConfigDb()`; Reset app is on another branch, agreed for the merge). It is a disposable cache: a corrupt file or failed migration deletes it through expo-sqlite (never the filesystem) and creates it again, at most once per run; busy, locked, I/O, disk-full, read-only and cannot-open errors never delete. Code: `src/core/config/published/runtime/storage/` only — never `core/db`, never its handle or `transact()`. Rules: [`DB_CONVENTIONS.md`](DB_CONVENTIONS.md) §10.

## 6b. Comment budget (hard limits)

Comments explain **why**, never what the code already says. Over-long comments go stale and get ignored.

- **JSDoc / block doc comments — max 5 lines.**
- **Multi-line inline comments — max 2 lines.**
- **Same-line (trailing) comments — 0–10 words.**

If an explanation genuinely needs more room, it belongs in a doc, not in the source.

## 7. White-label boundary (what may / may not differ per client)

Ships as **eZAZI (India)** and **eLCG (Nepal)** from one codebase (`@ezazi/config` — **shared with the web app**, so the boundary holds across *both* apps).

<!-- Superseded 2026-10-15 (Kaveri): names `@ezazi/clinical-rules` and the one clinical exception, per-client validation range values (decided 2026-10-14, §7a). Original text kept for reference:
**MUST be identical across all clients (shared code / `@ezazi/config` / `@ezazi/types`, never a per-client branch):** clinical rules & concept UUIDs, DB schema, sync payload shape & endpoints, validation logic, domain algorithms (risk scores, partograph/LCG, delivery/postpartum).
-->
**MUST be identical across all clients (shared code / `@ezazi/clinical-rules` / `@ezazi/config` / `@ezazi/types`, never a per-client branch):** clinical rules & concept UUIDs, DB schema, sync payload shape & endpoints, validation logic (the checks themselves — range *values* are the one exception, §7a), domain algorithms (risk scores, partograph/LCG, delivery/postpartum).

**MAY differ per client (via `@ezazi/config` client entries + `app.config.js` only):** app name/icon/splash/brand colors, default locale/language, calendar (BS/AD), dial-code + number length, server URLs per env, "powered by" mark, presentational/rollout flags **only**.

**Rule:** a new client = one new `ClientConfig` entry + assets. Clinical meaning goes in shared code, never a client config.

**Runtime server config (decided 2026-11-26, packages 2026-12-01):** `GET /api/config/getPublishedConfig`, validated by `@ezazi/schemas` and resolved by `@ezazi/services` ([ADR-0002](docs/adr/0002-config-code-in-hld-packages.md)), may change per deployment, without a release: module switches, showing/hiding fields outside clinical screens, mandatory flags, labels (as overrides of the translations), options, text rules. Clinical numbers (range min/max, alert thresholds, risk numbers) follow §7a and are **received but not applied** until clinical sign-off. Every field on a clinical screen is locked (interim). Everything else in the "MUST be identical" list above stays in code. Rules: [`CONFIG_CONVENTIONS.md`](CONFIG_CONVENTIONS.md).

<!-- 2026-12-15: records the 2026-12-09 birth weight decision here, so this section agrees with ADR-0004 and ADR-0009. -->
**Exception (decided 2026-12-09, recorded 2026-12-15):** the Stage 3 birth weight min/max is applied as soon as the server sends it, not held back for clinical sign-off. It has no code layer (Android has no range), so there is nothing awaiting sign-off to protect; it goes through its own guardrail resolver (`resolveBirthWeightBounds` / `resolveBirthWeight`) and applies to a Live Birth only ([ADR-0004](docs/adr/0004-clinical-numbers-in-three-layers.md) amendment, [ADR-0009](docs/adr/0009-stage3-delivery-form-config.md) item 8).

### 7a. Per-client validation ranges — the one clinical exception (decided 2026-10-14)

Requirement: every client captures **the same fields**, but a client may need **different validation ranges** (e.g. the allowed pulse). This is the only clinical value allowed to differ, and only in this shape:

<!-- Superseded 2026-12-01: alert thresholds and risk numbers may now differ per client profile and, after clinical sign-off, per server config ([ADR-0004](docs/adr/0004-clinical-numbers-in-three-layers.md)). Original text kept for reference:
- **Identical for every client:** fields, sections, options and their stored values, which card shows which field, card schedule, cross-field rules (e.g. diastolic < systolic), the validation functions themselves, and **alert thresholds** (WHO LCG — they drive `obs.comment` and the risk score). Only the numeric **min/max of a validation range** may differ.
-->
- **Identical for every client:** fields, sections, options and their stored values, which card shows which field, card schedule, cross-field rules (e.g. diastolic < systolic), the validation functions themselves, and **how** an alert compares (the bound kinds of WHO LCG / Android). Only **numbers** may differ: a validation range's min/max, an existing alert bound's value, and the risk-score numbers (not the cervix hour limits).
<!-- Superseded 2026-11-26: server config may now send range min/max (configurability decision 1). Original text kept for reference:
- **Where the values live:** only in `@ezazi/clinical-rules`, as named **range profiles**. `BASE_RANGES` holds the Android values; every profile, `default` included, lists **only the ranges it changes** and inherits the rest from `BASE_RANGES`. Never in `@ezazi/config`, never in an app, never fetched at runtime.
-->
- **Where the values live — three layers, highest wins, per field and per bound ([ADR-0004](docs/adr/0004-clinical-numbers-in-three-layers.md)):** (1) the Android base in `@ezazi/clinical-rules` (`BASE_RANGES`, `ALERT_THRESHOLDS`, `RISK_SCORE`); (2) the client's **profile** there (`RANGE_PROFILES`, `ALERT_PROFILES`, `RISK_PROFILES`), listing **only what it changes**; (3) server config, applied only through the package's resolvers (`resolveRangeTable`, `resolveAlertTable`, `resolveRiskScore`) and only when `APPLY_CLINICAL_OVERRIDES` is on (off until clinical sign-off). Never in `@ezazi/config`, never written in an app; the app's fallback config document carries none of these numbers.
<!-- 2026-12-15: records the 2026-12-09 birth weight decision here, so this section agrees with ADR-0004 and ADR-0009. -->
- **Exception — Stage 3 birth weight (decided 2026-12-09, recorded 2026-12-15):** it has no layer 1 or 2 (Android has no range), so an admin's min/max is applied straight away, not gated by `APPLY_CLINICAL_OVERRIDES`. Its guardrails: whole grams inside 0 to 99999, unit `g` or none, enforced for a Live Birth only ([ADR-0009](docs/adr/0009-stage3-delivery-form-config.md) item 8).
- **How a client gets its profile:** the validation functions take the profile id as an input. Each app maps its client to a profile id in **one place**, and a test checks that every registered client maps to an existing profile. Mobile: `src/core/config/rangeProfile.ts` (`RANGE_PROFILE` is the build client's profile, picked automatically).
- **Resolved tables reach the checks** as `ResolvedRangeTable` / `ResolvedAlertTable` / `ResolvedRiskScore`, passed wherever a profile id or table is accepted (`getCardErrors`, `getStepperSpec`, the typing checks, `getAlertCode`, `computeVisitRisk`). Mobile reads them per stage from the published-config store (`useRangeTable`, `useAlertTable`, `useRiskScore`, `loadConfigSnapshot`), never builds one itself.
- **Guard rails (enforced by the package's tests):** ranges — only `min`/`max`, `min < max`, inside `RANGE_OUTER_LIMITS` (clamped; interim: the input box), sent with their unit and decimals, and an override without them, in another unit or with other decimals is not used; one range sent from two places must match in both; alerts — only the number of a bound Android already has, inside the stage's input range, bounds not crossed, a strict bound never on the range's edge; risk — numbers ≥ 0, `mediumFrom` below `highAbove`. A bad value drops only itself.
- **Change control:** a profile change is a clinical change — it needs clinical review, like any other rule in the package.

## 8. Version bump policy

- **SDK-managed (§3B):** bump only via `npx expo install --fix`. Note `--fix` bumps runtime deps but leaves devDeps (`jest-expo`, `@types/react`, `react-test-renderer`) lagging — patch those by hand or hit peer conflicts.
- **Pinned minors (§3A), esp. pre-1.0 `drizzle-orm`:** require a named owner review + green `turbo run typecheck lint test` before merge. Escape valve: pin last-good exact version, open an issue — do not float.
- **Majors** of Node/React/RN/Expo SDK / any pinned lib: named reviewer, re-run the New-Arch gate (§5), migration note. One major per commit.

## 9. Non-negotiables (DO NOT)

- **DO NOT** re-propose **WatermelonDB, Redux/RTK, Realm, or PowerSync** (rejected). *(WMDB was fully removed in the SDK 57 migration — it does not come back.)*
- **DO NOT** let a feature call sync/API endpoints directly — go through `core/useCases` for local writes, repositories for reads, and the single sync module for pull/push.
- **DO NOT** call a repository writer directly for a child row (obs, patient attribute, visit attribute). The push reaches children *through* their parent, so a child written dirty under a clean parent is collected by nothing and never sent. `core/useCases` pairs the two inside one `transact()`.
- **DO NOT** store clinical data in Zustand; **DO NOT** hand-roll form state with `useState`.
- **DO NOT** hardcode SDK-managed versions (§3B).
<!-- Superseded 2026-10-15 (Kaveri): adds the §7a exception, per-client validation range values kept only in `@ezazi/clinical-rules`. Original text kept for reference:
- **DO NOT** put anything affecting clinical meaning in a per-client config (§7).
-->
<!-- Superseded 2026-11-26: server config may now send range min/max (configurability decision 1). Original text kept for reference:
- **DO NOT** put anything affecting clinical meaning in a per-client config (§7). Per-client validation range values are the single exception, and they live only in `@ezazi/clinical-rules` range profiles (§7a).
-->
<!-- Superseded 2026-12-01: alert and risk numbers join the exception (ADR-0004). Original text kept for reference:
- **DO NOT** put anything affecting clinical meaning in a per-client config (§7). Validation range min/max is the single exception: profiles in `@ezazi/clinical-rules`, and server values resolved only through its `resolveRangeTable` (§7a).
-->
- **DO NOT** put anything affecting clinical meaning in a per-client config (§7). The only exceptions are clinical **numbers** (range min/max, alert bound values, risk numbers): profiles in `@ezazi/clinical-rules`, and server values resolved only through its resolvers, after clinical sign-off (§7a). The Stage 3 birth weight min/max is applied without waiting for sign-off (decided 2026-12-09, recorded 2026-12-15; §7a).
- **DO NOT** write clinical rules or clinical values (card schedule, fields and options, validation ranges, alert thresholds) inside an app. They live in `@ezazi/clinical-rules`, which mobile and web both import — import from the package root only (eslint).
  - **Exception** (Arpan, 2026-12-17): Pregnancy Details keeps its admission limits (10 days, 44 weeks, 15 births, 8 abortions, 15 hours, gravida 20, parity vs age), its 39 risk factors and its labour onset and ruptured membrane options in `features/pregnancy-details/domain`, and the EDD rule (LMP + 280 days, `eddFromLmp`) in `core/utils/datetime.ts`, all ported from the legacy (`AdmissionValidator.kt`, `GregorianDateUtils.eddFromLmp`). Moving them to `@ezazi/clinical-rules` changes a package web uses, so it waits for its own go-ahead.
- **DO NOT** make mobile changes outside `apps/mobile/` — `apps/web` is off-limits for mobile work; shared `packages/*` are changed deliberately/coordinated (they affect web), never incidentally (see **Scope** above).
- **DO NOT** make a `packages/*` depend on an `apps/*` — dependencies flow apps → packages, never the reverse.
<!-- 2026-12-15: the Stage 3 delivery bar joined the presets. Original text kept for reference:
- **DO NOT** render the app bar inside a screen or build a screen-local one — it is mounted by the navigator via the presets in `navigation/screenOptions.tsx` (`brandAppBar`, `noHeader`, and the labour `patientAppBar` / `patientCaptureAppBar`) (the RN "BaseActivity"; MOBILE_STACK §3.1).
-->
- **DO NOT** render the app bar inside a screen or build a screen-local one — it is mounted by the navigator via the presets in `navigation/screenOptions.tsx` (`brandAppBar`, `noHeader`, the labour `patientAppBar` / `patientCaptureAppBar`, and the Stage 3 `deliveryAppBar`) (the RN "BaseActivity"; MOBILE_STACK §3.1).
- **DO NOT** downgrade to old architecture.
- **DO NOT** hand-edit `apps/mobile/android/` — it is regenerated by `expo prebuild` (§5).
- **DO NOT** register a second notify-kit `onBackgroundEvent` — the one handler lives in `index.js`; a new background service adds a branch there (§11). Enforced by eslint (`no-restricted-syntax`).
- **DO NOT** call `createApiClient` directly — every axios instance comes from `createAppApiClient()` in `core/api`, which is the one place both interceptors are attached: `trackApiActivity` (the progress spinner) and `logApiTraffic` (the debug traffic log). A client may opt out of the spinner with `{ showProgress: false }`, for calls that may run in the background (the sync client, and the published-config fetch at Splash — `core/api/config.api.ts`); the traffic log is always attached. *(Built 2026-12-13: step NET-2, commit `6a11c68`.)* A client made any other way is invisible to both and **nothing fails**, which is why this is a rule and not a convention. Enforced by eslint (`no-restricted-imports`); the factory and `__tests__` are the only exemptions. *(Arpan, 2026-11-17: every future API call is to be debuggable by default.)*
  - `logApiTraffic` is gated on **`__DEV__`**, not on `APP_ENV`. `APP_ENV` comes from `EXPO_PUBLIC_APP_ENV`, which `env.ts` defaults to `'development'` when unset — so a local release build reads `.env` and an EAS *preview* build reports `'preview'`, and both would have logged. `__DEV__` is false in every release bundle whatever the env says, and being a compile-time constant it lets the minifier drop the body. Same gate expo-sqlite uses for its own devtools client.
  - It logs like Retrofit's `HttpLoggingInterceptor` at BODY level: the route, status and time, and the request, reply and error bodies, so a 4xx shows the server's own reason (Arpan, 2026-12-16). The credential is never printed: auth is reported as a kind — `basic` / `bearer` / `none` — never a value. A body longer than `BODY_LIMIT` (4,000 characters, `core/utils/logging/apiLogger.ts`) is cut with a note of how much was left out, so a pull page or a base64 photo does not bury every other line. *(Until 2026-12-16 this said it logs "no headers and no bodies", on purpose. That cut was made without Arpan, who had asked for a logger like Retrofit's, and it hid a push's 422 reason.)*
  - **It cannot see the archive download.** The zip comes down through our own native module (`modules/ezazi-native`, `downloadFile`), which never touches axios or XHR, so neither this nor the DevTools Network panel shows it; a failed download is logged by the first sync through `logApiError` instead, and a good one logs nothing. *(Built 2026-12-13: steps NET-12 and CYCLE-4, commits `6a11c68` and `fe94b9d`. Until 2026-12-15 this said the archive endpoint logs its own lines, as the deleted one did. Until 2026-12-16 it named `File.downloadFileAsync`, whose OkHttp defaults gave up after 10 s with no bytes; audit B1.)* Budget for that when a download appears to be doing nothing — there is no request to watch.

> **Related artifacts:** the external prompt library (v1.1) still references WMDB commands (needs v1.2).

## 10. Open decisions & status

- **🔴 REMOVED, BEING REBUILT — the sync engine:** hand-rolled and owned by us. The single-seam design (§4) is **locked** and survives untouched. **The module itself was deleted on 2026-12-02**, along with the archive download and the sync-status store. The rebuilt one runs: Home's bootstrap runs the first download, and Refresh and a registration save run a sync. Logout starts one in the background, and Reset app pushes first and waits; nothing calls the Reset app store yet, the menu is parked (`.notes/SYNC_BUILD_PLAN.md` Q30). *(Built 2026-12-15: steps TRIG-8 to TRIG-10. Until then this said logout and Reset app do not sync yet.)* *(Built 2026-12-15: steps TRIG-3 to TRIG-7, commit `6c0d7b1`. Until then this said the app "reaches Home with no sync at all".)* The reason was readability, not correctness: the code worked, and nobody could explain it — an engineer coming from the legacy Android app found no name they recognised. It is being rebuilt at **`apps/mobile/src/core/sync`** (the path moved too) to [`.notes/SYNC_PLAN.md`](.notes/SYNC_PLAN.md), which is local-only and carries the whole port as numbered specs, in groups, with the wire format and the legacy facts measured rather than remembered. **Nothing of the old module is running.** Read that plan before building any part of sync; do not reconstruct the deleted files from this section.
- **✅ DONE — the DB layer:** FK/dirty-flag indexes, `relations()`, the `schema/` split, 12 repositories behind `core/db/repositories/index.ts`, and 22 test specs. Migrations apply through `migrate()` inside `ensureSchema()`, **not** `useMigrations`. Rules that no tool could enforce are in [`DB_CONVENTIONS.md`](DB_CONVENTIONS.md); five of them are now eslint rules.
- **🟠 IN PROGRESS — server-driven config (`getPublishedConfig`):** plan steps 1–3 done 2026-12-01 (contract in `@ezazi/schemas`, resolver in `@ezazi/services`, clinical layers in `@ezazi/clinical-rules`, `config.db`, runtime and guards, device-checked on the 8.7" tablet); decisions in [`docs/adr/`](docs/adr/README.md), plan in [`configurability/IMPLEMENTATION_PLAN.md`](configurability/IMPLEMENTATION_PLAN.md). Open: joint sign-off of the contract (ADR-0001), clinical outer limits and core fields, the web Dockerfile lines, wiring screens (plan step 4 onward).
- **⏳ REMAINING build-out** (LiveKit / Firebase / background-task services) — tracked in [`MOBILE_STACK.md`](MOBILE_STACK.md) §7. *(The feature-modular restructure itself is ✅ done — 2026-09-10.)*
- **✅ VALIDATED — Drizzle at runtime:** confirmed on hardware 2026-10-12 on a fresh install — the two migrations that existed then applied, 17 tables, 23 indexes, `tbl_app_state` seeded `pending`. **`0002` landed after that run and has not been exercised on a device.** *(Corrected 2026-12-09: since 2026-12-06, commit `3ad191c`, `drizzle/` holds one migration, `0000_huge_robbie_robertson.sql`. `0001` to `0003` are gone.)* The first sync drove the layer on-device until 2026-12-02: the pull writer called eight repositories plus `appStateRepo.setPullCursor` inside one transaction. That code is deleted. Its replacement writer, `core/sync/savePullData.ts`, is rebuilt, and the zip reader and the page walk call it (2026-12-13: steps PULL-1 and PULL-6, commit `07790fc`). Since 2026-12-15 the app calls them: Home's bootstrap runs the first download, and Refresh and a registration save run a sync (steps TRIG-3 to TRIG-7, commit `6c0d7b1`). *(Until 2026-12-15 this said nothing calls it yet, so nothing exercises those repositories on a device today.)* Still untouched on-device: every writer reached only from a local-create path, since the unit tests exercise those against sql.js, not expo-sqlite.
<!-- Superseded 2026-12-03: @ezazi/config is now adopted by mobile (docs/adr/0006). Original text kept for reference:
- **🟠 PARTIAL — shared-package adoption: `@ezazi/api-client` ✅ done, `@ezazi/config` + `@ezazi/types` ❌ not yet.**
-->
- **🟠 PARTIAL — shared-package adoption: `@ezazi/api-client` ✅ done, `@ezazi/config` ✅ done (client profiles), `@ezazi/types` ❌ not yet.**
  - **Done (2026-09-10):** `apps/mobile` now consumes `@ezazi/api-client`. The five files it had duplicated — `createApiClient`, `interceptors`, `ApiError`, `mapAxiosError`, `ApiResult` — were byte-identical copies and have been **deleted**; `src/core/api` is now the thin adapter the design always called for (`client.ts` supplies the secure-store token provider + refresh-on-401 dedupe; `logApiError` stays RN-only because LogBox hijacks `console.warn`; `responseHandler` + `*.api.ts` stay mobile-owned). The 35 unit tests covering the extracted code moved with it into `packages/api-client` as vitest specs — the package previously had **none**, so both apps were relying on untested shared transport code. *(Path corrected 2026-11-10 — the folder was `src/services/api` on 2026-09-10 and has since moved to `src/core/api`; there is no `src/services/` today.)*
  - **Deliberate:** `src/core/api/index.ts` does **not** re-export the shared symbols. Import them from `@ezazi/api-client` directly — a local alias is exactly how the two apps drifted apart the first time.
<!-- Superseded 2026-12-03: mobile now builds its client profiles from @ezazi/config's shared profiles (docs/adr/0006). Original text kept for reference:
  - **Still open:** nothing in `apps/mobile/src` imports `@ezazi/config` or `@ezazi/types` (verify: `grep -rn '@ezazi/' apps/mobile/src`). Mobile still runs its own `src/config/clients/{registry,types,default,nepal}`. `packages/config` is already generalized for this — `ClientBrandConfig<TAsset>` exists precisely so mobile can instantiate it as `ClientBrandConfig<ImageSourcePropType>` while web uses `ClientBrandConfig<string>`. Two live copies of the client registry put the §7 white-label boundary at risk of silent divergence, so this is the next one to close.
-->
  - **Done (2026-12-03): `@ezazi/config`.** Each client's shared facts (country, calendar, language, phone, postal code, brand colours, "powered by" mark) live once in `packages/config/src/clients/` (`DEFAULT_CLIENT`, `NEPAL_CLIENT`); mobile's `src/core/config/clients/{default,nepal}.ts` spread them and add only images, display name and servers ([ADR-0006](docs/adr/0006-shared-client-profiles-in-ezazi-config.md)). Web keeps its own values until the web team adopts the profiles. **Still open:** `@ezazi/types` (waits for the backend OpenAPI, ADR-0002).
- **🟠 PARTIAL — CI + testing:** `.github/workflows/mobile-ci.yml` runs `turbo run typecheck lint test` (Node 20) on PRs touching `apps/mobile`/`packages`. **Still missing:** coverage thresholds and `expo-doctor`. *(The boundaries rule runs at `error` in the lint step, and the Drizzle schema/repository tests exist — 22 specs under `core/db/__tests__/`.)*
<!-- Superseded 2026-10-08 — kept for history. notify-kit was adopted for the labour monitor and the
     low-battery alert (see the replacement entry below and §11), so "adopt only if…" no longer describes
     the repo. The single-maintainer risk it named still stands and is carried into the new entry.
- **🟡 REVISIT — `react-native-notify-kit`:** adopt only if continuous background sync is needed **and** foreground+FCM proven insufficient. Android-only; single-maintainer risk.
-->
- **✅ ADOPTED (2026-10) — `react-native-notify-kit`:** in use for background services (§11) — the labour monitor's foreground service + AlarmManager backbone, and the low-battery alert. Adopted because the 2026-10-01 soak test showed a JS timer stops once the app is backgrounded, and only an OS alarm (`SET_EXACT_AND_ALLOW_WHILE_IDLE`) kept firing through Doze. **Still open:** Android-only; single-maintainer risk; whether *sync* (as opposed to monitoring) also needs it is still undecided — the original foreground+FCM question for sync stands.
- **🟡 REVISIT — Drizzle 1.0 GA:** move off 0.45.x when GA.
- **🟡 REVISIT — TypeScript 6:** held at 5.9 via `expo.install.exclude`.

## 11. Background services (labour monitor, low-battery alert)

> Added 2026-10-08. Code: `src/core/services/monitor/` and `src/core/services/batteryGuard/` — each has a README with the full detail. This section holds the rules; the one-line tripwires are in [`CLAUDE.md`](CLAUDE.md).

<!-- 2026-11-06 Kaveri: the foreground-service runner is gone and unmount no longer stops a service (card-alarm redesign, CARD_ENGINE_ALARM_PLAN.md).
**Where they live and how they run.** Long-lived background services go in `core/services/<name>/`. Each exposes a `use<Name>(enabled)` hook that `App.tsx` (the composition root) calls with `authStatus === 'authenticated'` — so a service starts after login and its cleanup stops it on logout. Anything the OS must be able to call after killing the process (the foreground-service runner, the background-event handler) is registered in `index.js`, at boot.
-->
**Where they live and how they run.** Long-lived background services go in `core/services/<name>/`. Each exposes a `use<Name>(enabled)` hook that `App.tsx` (the composition root) calls with `authStatus === 'authenticated'` — so a service starts after login and only logout (`enabled` true → false) stops it; an unmount alone (the app swiped from Recents) does not. Anything the OS must be able to call after killing the process (the `CardScan` headless task, the notify-kit background-event handler) is registered in `index.js`, at boot.

<!-- 2026-11-06 Kaveri: the dataSync foreground service was removed: Android 15+ stops it after 6 hours a day (open point #22).
**Native config they depend on** (`app.config.js`): the `SCHEDULE_EXACT_ALARM` permission, `POST_NOTIFICATIONS`, and the notify-kit plugin with `foregroundService.types: ['dataSync']`.
-->
**Native config they depend on:** the local Expo module `modules/card-alarm` (Kotlin; its own manifest declares the alarm receiver, the `shortService` scan service, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`), `POST_NOTIFICATIONS` (`app.config.js`), and the notify-kit plugin for notifications only (no foreground service).

**Rules — each one learned on a device, none caught by tsc/jest:**

<!-- 2026-11-06 Kaveri: the wake-up is now the card-alarm module, not a notify-kit trigger.
1. **A JS timer is not a background clock.** RN's `setInterval`/`setTimeout` fire on Android Choreographer frame callbacks, which stop once there is no visible window. No wake lock, Doze exemption or headless task changes that (2026-10-01 soak test, emulator + Galaxy Tab A11). Anything that must fire while backgrounded uses an AlarmManager trigger (`SET_EXACT_AND_ALLOW_WHILE_IDLE`).
-->
1. **A JS timer is not a background clock.** RN's `setInterval`/`setTimeout` fire on Android Choreographer frame callbacks, which stop once there is no visible window (2026-10-01 soak test, emulator + Galaxy Tab A11). Anything that must fire while backgrounded uses an alarm of `modules/card-alarm`. (A timer *inside* the running `CardScan` task does work: the task is active. The task uses one to wait the last seconds to the due time.)
<!-- 2026-11-06 Kaveri: now required on splash, as Android.
2. **Exact alarms need `SCHEDULE_EXACT_ALARM`.** Without it the trigger silently falls back to an inexact alarm that Android may delay by minutes (seen in logcat).
-->
2. **Exact alarms need "Alarms & reminders".** `SCHEDULE_EXACT_ALARM` is not granted on install (Android 14+); without it every alarm silently becomes inexact and may be minutes late. The splash screen blocks the app until it is on, with Android's own dialog (da07197).
<!-- 2026-11-06 Kaveri: no trigger chain runs through notify-kit any more.
3. **Only one `onBackgroundEvent` per app.** A second registration replaces the first and silently kills the other service's alarm chain. It lives in `index.js`; add a branch per trigger id. Enforced by eslint (§9).
-->
3. **Only one `onBackgroundEvent` per app.** A second registration replaces the first. It lives in `index.js` and today only receives notification taps; no alarm runs through notify-kit. Enforced by eslint (§9).
<!-- 2026-11-06 Kaveri: notify-kit trigger delivery is no longer used (it has no keep-alive while JS runs).
4. **Handle trigger delivery in the foreground too.** `onBackgroundEvent` misses deliveries while the app is open, so each service also subscribes with `onForegroundEvent`. The delivery handler is what re-arms the next alarm — missing one foreground delivery ends the chain (the 15-minute soak recorded zero backbone ticks for this reason).
-->
4. **Background work runs inside the card-alarm service, never straight from an alarm event.** Android 14+ freezes an app about 10 s after an alarm receiver ends, and notify-kit ends its receiver before JS even starts, holding nothing. `CardScanService` (a `shortService` foreground service started from the alarm, which Android allows) holds a wake lock and keeps the process unfrozen until the `CardScan` task resolves, app open or closed.
<!-- 2026-11-06 Kaveri: the flag moved to the native module.
5. **Clear the "running" flag before cancelling the trigger.** The delivery handler reads that flag to decide whether to re-arm; clearing it first stops an in-flight delivery from re-arming after stop/logout.
-->
5. **Clear the "running" flag before cancelling the alarms.** The native flag (`CardAlarmState`, written with `commit`) is checked by the receiver and by every arm call; clearing it first stops an in-flight wake-up from re-arming after logout. The battery guard's own AsyncStorage flag follows the same order.
6. **A notification channel's importance and sound are fixed at creation.** Later changes are ignored on-device. To change them, create a new channel id (hence the `-v2` ids).
7. **Start only after login.** Starting on mount raced SplashScreen's own `POST_NOTIFICATIONS` request and hung Splash on "Loading…".
<!-- 2026-11-06 Kaveri: the long-running service and its startup retry are gone.
8. **`startForegroundService()` can be refused** (`ForegroundServiceStartNotAllowedException`) when Android does not consider the app visible — e.g. a cold start behind the lock screen. Starting must retry, never fail silently.
-->
8. **No long-running foreground service.** `dataSync` is stopped after 6 hours a day on Android 15+ (2026-11-01 device run: 40–90 min gaps). One short service per wake-up instead. A refused start is written to the wake log, and the watchdog alarm (2 min after the due time) tries again.
9. **Stop everything on logout**, including any `ongoing` notification, which the user cannot swipe away.

**Card engine** (`core/services/cardGeneration/`, added 2026-10-23; Android's `CardGenerationEngine`):

<!-- 2026-11-06 Kaveri: the 1-minute scan is replaced by due-time alarms (CARD_ENGINE_ALARM_PLAN.md).
10. **Scan every minute, after the re-arm.** The backbone delivery re-arms first, then calls `runCardScan`, so a failed scan never ends the alarm chain. One more scan runs right after login as a catch-up.
-->
10. **Wake at the due time, scan, then re-arm in `finally`.** An alarm clock rings 20 s before the earliest due card (the only alarm Android never defers); the task waits for the due second, so the card's time is its due time and no delay carries forward (Android's whole-minute arming drifts about 15 min over Stage 1). A watchdog exact alarm 2 min after the due time covers a failed wake-up. Every scan re-arms both, so a failed scan never ends the chain (a still-due card is rescanned at most twice, then retried in a minute). Re-arm after anything that changes the next due card: login, return to the app, Start Stage 2, a visit start; boot, app update, clock change and exact-alarm access granted wake the scan natively. No alarm once Decision Pending is set.
11. **No session, no scan.** `runCardScan` returns without opening the database when there is no access token or writer identity (§6).
<!-- 2026-11-06 Kaveri: later callers now rerun instead of reusing an older result; duplicate guard added.
12. **One scan at a time, one transaction per visit.** An overlapping call shares the running scan's result; each visit's new card, Decision Pending flag and missed markers are written together. A visit that fails is logged and skipped, so the others still get their cards (a deviation: Android aborts the whole tick; decided 2026-10-27, Kaveri).
-->
12. **One scan at a time, one transaction per visit.** An overlapping call with the same or an earlier time shares the running scan's result; one with a later time gets one more scan right after it, so a card falling due mid-scan is never missed. Each visit's new card, Decision Pending flag and missed markers are written together, and a card whose name the visit already has (not voided) is never written again (Android's `isEncounterAlreadyAvailable`). A visit that fails is logged and skipped, so the others still get their cards (a deviation: Android aborts the whole tick; decided 2026-10-27, Kaveri).
13. **New-card alert on its own channel** (`labour-new-card-v1`, sound `al_1`, bundled by `plugins/withAlertSound.js`). Rule 6 applies: a change of sound or importance needs a new channel id.

<!-- 2026-11-06 Kaveri: the 1-minute alarm and the 5 s heartbeat are gone.
**Current state:** the 1-minute alarm is the production cadence (decided 2026-10-23). The 5 s heartbeat is foreground-only and for dev visibility — see the monitor README.
-->
**Current state:** due-time alarms (`modules/card-alarm`) since 2026-11-06; the battery guard checks every 5 minutes on the same module. Every wake-up is written to a wake log (`Android/data/org.intelehealth.ezazi/files/card-wakes.log`, times only) — see the monitor README.

---
_Structure & the "why": [`MOBILE_STACK.md`](MOBILE_STACK.md) · Monorepo: [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md)._
