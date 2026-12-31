# Mobile Stack — Folder Structure & Architecture (`@ezazi/mobile`)

> **Read this when:** adding or moving a file, creating a new feature, or deciding where code belongs. **Do not read it to answer "may X import Y" — that is enforced by eslint; run `npm run lint`.** Always-loaded summary: [`CLAUDE.md`](CLAUDE.md).
>
> Companion to [`ARCHITECTURE_RULES.md`](ARCHITECTURE_RULES.md) (stack + versions) and the monorepo overview [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md). Defines **how `apps/mobile` is organized** and **why**. Pattern is **LOCKED**. (The sync engine is **ours to hand-roll** — the single-seam rule is locked. The module was deleted on 2026-12-02 and is being rebuilt at `core/sync`: the pull writer, the push builder, the push-reply writer, the transport and the sync cycle are back. The app syncs on the first download, on the app bar's sync icon (every screen with the bar; Home's Refresh button until 2026-12-27), on the sync icon in the End Shift and Transfer Patients To headers (since 2026-12-28) and after a registration saves; logout starts a sync in the background, and Reset app pushes first and waits (the app bar menu's Reset app row starts it since 2026-12-27) — §7. *Built 2026-12-13 (commits `6a11c68`, `ef53640`, `fe94b9d`) and 2026-12-15 (steps TRIG-3 to TRIG-7, commit `6c0d7b1`; logout and Reset app: steps TRIG-8 to TRIG-10). Until 2026-12-15 this said there is no transport and no orchestrator, so nothing syncs yet, and then that logout and Reset app do not sync yet.*)
>
> **Current state:** `apps/mobile/src` **is** feature-modular — the layout below is live, not aspirational (restructure Phases 0–4, 2026-09-10; see [`RESTRUCTURE_PLAN.md`](RESTRUCTURE_PLAN.md)). Import boundaries are enforced by eslint (§6), so `npm run lint` is the source of truth for "may X import Y".

## 1. Architecture pattern

<!-- Superseded 2026-10-15 (Kaveri): adds `@ezazi/clinical-rules`, the new shared clinical rules package (commit 3083a9e), so mobile and web use one copy of the rules. Original text kept for reference:
**Feature-modular + layered** (pragmatic MVVM / Clean-lite) inside `apps/mobile`, on top of **shared monorepo packages**. Organize by feature; layer inside each feature. Cross-app contracts (HTTP client, client config, domain types) live in `packages/*` and are shared with the doctor **web** app — not re-implemented per app.
-->
**Feature-modular + layered** (pragmatic MVVM / Clean-lite) inside `apps/mobile`, on top of **shared monorepo packages**. Organize by feature; layer inside each feature. Cross-app contracts (HTTP client, clinical rules, client config, domain types) live in `packages/*` and are shared with the doctor **web** app — not re-implemented per app.

## 2. Folder structure (in the monorepo)

> This is the **live** layout. Built today: `auth/`, `home/`, `patient/`, `search/`, `labour-care-guide/`, `pregnancy-details/`, `shift/` (End Shift, 2026-12-25). The rest (`visit/`, `postpartum/`, `prescription/`, `teleconsult/`) are still to be built — they follow the same shape (§9).

```
ezazi-monorepo/
├── packages/                         # shared across apps (mobile + web)
│   ├── api-client/  (@ezazi/api-client)  # axios client, interceptors, ApiResult, endpoints
│   ├── clinical-rules/ (@ezazi/clinical-rules) # pure clinical rules: cards, SOS, fields, ranges, validation; no DB, no uuids
│   ├── config/      (@ezazi/config)      # multi-tenant client registry + env contracts
│   ├── schemas/     (@ezazi/schemas)     # zod contracts shared with the backend (getPublishedConfig)
│   ├── services/    (@ezazi/services)    # pure business logic over schemas + clinical-rules (config resolver)
│   └── types/       (@ezazi/types)       # shared domain types (patient, visit, obs, …)
│
├── apps/
│   ├── web/                          # doctor webapp (React/Vite) — separate rules TBD
│   └── mobile/   (@ezazi/mobile)      # THIS app
│       ├── app.config.js · eas.json · babel/metro/jest.config.js · App.tsx
│       ├── modules/ezazi-native/     # local Expo module (Kotlin): the first-sync zip download, Reset app's process end
│       └── src/
│           ├── core/                 # mobile-only shared spine
│           │   ├── db/               #   expo-sqlite + Drizzle: schema, repositories, live queries
│           │   │   ├── schema/ · repositories/ · constants/
│           │   │   └── seeds/        #   dev-only fake patients (EXPO_PUBLIC_DEV_SEED); never pushed
│           │   ├── sync/             #   the SINGLE sync engine (owns EMR-Middleware pull/push); moved out of db/ 2026-12-02, being rebuilt (§7)
│           │   ├── services/         #   long-lived singletons via hooks:
│           │   │   ├── photo/        #   camera + gallery capture (livekit/ · socket/ · firebase/ are not built — §7)
│           │   │   ├── monitor/      #   labour monitor: card alarms (modules/card-alarm) + scan task (ARCHITECTURE_RULES §11)
│           │   │   ├── cardGeneration/ # minute card scan, run by the monitor; its new-card alert is in notifications/ (ARCHITECTURE_RULES §11)
│           │   │   ├── batteryGuard/ #   low-battery dialog + when to warn; the warning itself is in notifications/ (ARCHITECTURE_RULES §11)
│           │   │   ├── notifications/ # THE one place in JS that fires a notification: every type, one function each (its README)
│           │   │   ├── fcm/          #   push (Firebase Cloud Messaging): token upload + incoming pushes, shown through notifications/
│           │   │   ├── files/        #   chunk reader for big files, e.g. the first-sync zip (added 2026-12-13)
│           │   │   └── storage/      #   secure-store (JWT) + async-storage wrappers
│           │   ├── ui/               #   RN design-system primitives (AppButton, …) + screen shells (§3.1)
│           │   │   ├── icons/        #   one component per Figma icon + the 24×24 AppIcon registry (§2.1)
│           │   │   ├── illustrations/ #  vector illustrations and background shapes
│           │   │   ├── hooks/        #   UI/layout hooks (useResponsive)
│           │   │   └── ThemeContext.tsx  # the design system's own provider
│           │   ├── config/           #   env · theme · clients/ · app-wide remote config
│           │   ├── session/          #   auth.store — app-wide session (navigation routes on it)
│           │   ├── i18n/ · utils/    #   locales, logger, calendar (BS/AD)
│           │   ├── api/              #   thin mobile adapter over @ezazi/api-client (auth token, storage)
│           │   └── useCases/         #   local writes: pairs every child write with its parent's dirty flag
│           ├── features/             # one folder per feature; MIRRORS legacy modules (§8)
│           │   ├── auth/
│           │   │   ├── screens/ components/ data/   ( + stores/ domain/ as needed )
│           │   ├── home/             #   post-login landing (legacy HomeActivity)
│           │   ├── patient/ · search/ · visit/ · labour-care-guide/ · pregnancy-details/ · shift/ · postpartum/ · prescription/ · teleconsult/
│           ├── navigation/           # auth-gated root navigator + the five header presets (no per-feature navigators yet)
│           └── types/                # ambient declarations only (process.d.ts)
```

<!-- Superseded 2026-10-22 (Kaveri): `ui/` also holds the screen body shells (§3.1), added with the shared app bar (commit e0c1511). Original tree line kept for reference:
│           │   ├── ui/               #   RN design-system primitives (AppButton, …)
-->

### 2.1 Settled placements (Phase 0, 2026-09-10)

Six things exist in the flat `src/` that the tree above previously had no home for. Decided once, here, so
they do not become ad-hoc calls mid-move. Tracked in [`RESTRUCTURE_PLAN.md`](RESTRUCTURE_PLAN.md).

| Today | Home | Why |
|---|---|---|
| `services/storage/` | `core/services/storage/` | Core infra — `core/api` depends on it for the JWT. Widens `core/services` beyond the native singletons. |
| `context/ThemeContext.tsx` | `core/ui/` | It is the design system's own provider, not app-level plumbing. |
| `hooks/useResponsive.ts` | `core/ui/hooks/` | Layout hook; every inbound edge comes from UI. |
| `config/env.ts` · `config/theme.ts` | `core/config/` | Read by screens and components alike — must sit where any feature may import it. |
| `screens/home/HomeScreen.tsx` | `features/home/` | Adds `home` to the feature list (§8). |
| `stores/featureConfig.store.ts` · `services/api/config.api.ts` · `types/config.types.ts` | `core/config/` → replaced 2026-12-01 by `core/config/published/` | App-wide published config — consumed by navigation and several features, so it belongs to no single feature. Since 2026-12-01: contract in `@ezazi/schemas`, resolver in `@ezazi/services`, runtime + `config.db` cache + hooks in `core/config/published/` ([CONFIG_CONVENTIONS.md](CONFIG_CONVENTIONS.md)). |

<!-- Superseded 2026-12-01: the 2026-08 published-config files were removed and replaced by `core/config/published/` (CONFIG_CONVENTIONS.md, docs/adr/0002). Original table row kept for reference:
| `stores/featureConfig.store.ts` · `services/api/config.api.ts` · `types/config.types.ts` | `core/config/` | App-wide published config — consumed by navigation and several features, so it belongs to no single feature. |
-->

**Added in Phase 4** — a seventh, surfaced by the boundary checker rather than by inspection:

| Today | Home | Why |
|---|---|---|
| `stores/auth.store.ts` | `core/session/` | Planned for `features/auth/stores/`, but enforcing feature isolation exposed `HomeScreen` importing it for logout, and the root navigator routes on its `status`. App-wide session state belongs to no single feature — the same reasoning already applied to `featureConfig.store`. |

**Added 2026-10 — background services:**

| Today | Home | Why |
|---|---|---|
| labour monitor | `core/services/monitor/` | Long-lived and app-wide: started from `App.tsx` once authenticated, and re-invoked by the OS via `index.js`. Belongs to no single feature — `features/labour-care-guide` will *read* its results, not own it. |
| low-battery alert | `core/services/batteryGuard/` | Same lifecycle as the monitor. Its dialog (`core/ui/LowBatteryDialog`) is rendered once, from `RootNavigator`, so it can appear over any screen. |
| notifications (2026-12-30) | `core/services/notifications/` | The only place in the app's JavaScript that fires, updates or clears a notification: every JavaScript notification type lives there, one function each (Kaveri's two Kotlin notices stay in `modules/card-alarm`: the module README, section 1), and eslint refuses `react-native-notify-kit` everywhere else in `src/` and `App.tsx` (`index.js` and `plugins/` are not linted). `useNotifications` (from `App.tsx`) takes the screen-opening function from navigation, because core may not import navigation, and waits for login and the database, so a tap never opens a screen before its tables exist. |
| push (2026-12-30) | `core/services/fcm/` | Firebase Cloud Messaging: the device-token upload and incoming pushes, shown through `notifications/`. `fcmNative.ts` is the only file that imports Firebase; the background handler is set in `index.js`. |

**Added 2026-10-26 — icons (Kaveri, Stage 1 observation work):**

| Today | Home | Why |
|---|---|---|
| `core/ui/icons.tsx` | `core/ui/icons/` (import from `@/core/ui/icons`) | One file per exported Figma icon, named `<Figma icon name>Icon` (e.g. `PillIcon`), never after where it is used; `AppIcon` + `iconPaths.ts` keep the 24×24 registry. |
| login/splash waves, splash hills | `core/ui/illustrations/backgroundShapes.ts` | Background shapes, not icons. |

Two related notes:

- **`config/clients/*` moves to `core/config/clients/` as-is.** Replacing that local mirror with
  `@ezazi/config` is a *separate* open item (ARCHITECTURE_RULES §10) — do not conflate the two moves.
- **`src/types/` survives, but for ambient declarations only** (`process.d.ts`). Domain types belong in
  `@ezazi/types`; feature-local types belong in that feature's `domain/`.

**What moved to shared packages:** the pre-monorepo `core/api` is now `@ezazi/api-client`. `@ezazi/config` and `@ezazi/types` exist as packages but mobile does not import them yet — `core/config/clients/*` is still a local mirror (ARCHITECTURE_RULES §10).. `apps/mobile/src/core/api` is now just a **thin adapter** (inject the auth token from secure storage, wire the mobile error/Result handling) over `@ezazi/api-client`.

**What stays mobile-only:** `db` (offline SQLite/Drizzle — the web app is online), `services` (native RN: LiveKit, socket, FCM, Firebase), `ui` (RN primitives), `navigation`, and all `features/*`.

**Rule of thumb:** a feature imports from `apps/mobile/src/core/*`, the `@ezazi/*` packages, and its own folder — **never** another feature's internals (§6). Apps depend on packages; packages never depend on apps.

## 3. Layer responsibilities

<!-- Superseded 2026-10-23 (Kaveri): clinical logic moved to the shared @ezazi/clinical-rules
package (ARCHITECTURE.md, commit 3083a9e), so web and mobile use one copy. Original Domain row:
| Domain | `features/*/domain` + `@ezazi/types` | Entities, zod schemas, real logic (partograph, risk scores, LCG) | Grow thick |
-->

| Layer | Where | Does | Must NOT |
|---|---|---|---|
| Presentation | `features/*/screens`, `components` | Render, dispatch to stores/hooks | Contain business logic, DB, or network |
| State | `features/*/stores` + DB live queries | Session/UI state; expose domain data | Duplicate DB rows |
| Domain | `features/*/domain` + `@ezazi/types` | Entities, zod schemas, mapping between screens and stored data. Clinical logic (partograph, alerts, risk scores, LCG) lives only in `@ezazi/clinical-rules` | Grow thick; re-implement a clinical rule |
| Data | `features/*/data`, `core/useCases`, `core/db`, `@ezazi/api-client` | Repositories over DB ⊕ API; `core/useCases` pairs every local child write with its parent's dirty flag; the sync engine | Let features bypass it; call a repository writer for a child row |
| Services | `core/services` | Long-lived singletons via hooks | Live in the component tree |

**Flow:** Screen → Zustand store / Drizzle `useLiveQuery` (ViewModel) → repository in `features/*/data` → **`core/useCases` for writes**, `core/db` for reads, and/or `@ezazi/api-client` → the sync engine reconciles in the background. Navigation is reactive off auth state.

### 3.1 App bar & screen shells — the RN "BaseActivity" (rule, 2026-10-21)

Android shares a toolbar by having activities extend `BaseActivity`. In React Navigation the standard equivalent is the **navigator's `header` option**: set once on a navigator or group, every screen in it gets the app bar, and a screen that doesn't want it opts out with one line. Screens never render the app bar themselves.

**Header presets** — `src/navigation/screenOptions.tsx` (the only five; the labour pair added 2026-10-27, `ownHeader` 2026-12-25):

| Preset | Gives |
|---|---|
| `brandAppBar` | `core/ui/BrandAppBar` (Ezazi logo · "Last Refreshed" · green sync icon · menu button; Figma `653:2700`) |
| `noHeader` | no header — the root navigator's default |
| `ownHeader` | no header, for a screen that draws its own header on white (End Shift and Transfer Patients To) |
| `patientAppBar` | labour `PatientAppBar` for the route's `visitUuid`: patient line, View LCG / Postpartum Report, close (Timeline) |
| `patientCaptureAppBar` | the same bar with back first instead of close (card capture) |

**How to apply** (`src/navigation/RootNavigator.tsx`):

```tsx
<Stack.Navigator screenOptions={noHeader}>                    {/* default: no header */}
  <Stack.Screen name="Login" component={LoginScreen} />       {/* inherits noHeader */}
  <Stack.Screen name="PrivacyNotice" component={PrivacyNoticeScreen} options={brandAppBar} /> {/* opts in */}

  <Stack.Group screenOptions={brandAppBar}>                   {/* post-login: app bar by default */}
    <Stack.Screen name="Home" component={HomeScreen} />       {/* inherits brandAppBar */}
    <Stack.Screen name="Timeline" component={TimelineScreen} options={patientAppBar} /> {/* labour bar */}
  </Stack.Group>
</Stack.Navigator>
```

Rules:

- **The app bar is mounted by the navigator only.** Never import `BrandAppBar` in a screen, and never build a screen-local top bar, logo row or "Last Refreshed" label.
- **Every preset sets `statusBarStyle`** (2026-12-25, Home Screen U11 audit; Splash and `App.tsx` 2026-12-29). In react-native-screens 4.26 (Android), once any screen sets a status bar style, every later screen change applies one, and a screen that sets none gets white icons — white on the white app bar. Dark icons (`'dark'`) on a light top, white (`'light'`) on a dark one: only `noHeaderOnPurple` (Splash) is `'light'`. These presets are the only status bar setting: `App.tsx` mounts no `StatusBar`. Its old `style="auto"` followed the phone's dark mode (the app has no `expo-system-ui`, so `userInterfaceStyle: 'light'` does nothing on Android) and turned the icons white on white. A new preset must set it too (`navigation/__tests__/screenOptions.test.tsx` checks every preset).
- **Defaults live on the group, exceptions on the screen.** A group's `screenOptions` is whatever most of its screens need; a screen that differs sets `options={brandAppBar}` / `options={noHeader}` where it is registered. A header that must toggle at runtime (e.g. full-screen mode) uses `navigation.setOptions({ headerShown })`.
- **"Last Refreshed" shows the pull cursor.** `BrandAppBar` reads `tbl_app_state.last_successful_pull_time` with `useLiveQuery`, and only once `dbBootstrap.store` says the database is `ready`; before that it shows a dash; before login the bar draws nothing (see the next rule). The value is the server's `pullexecutedtime` from the last pull that landed (Arpan, 2026-12-11), shown as `DD MMM YYYY HH:mm`, and a dash while the cursor is still at the epoch. There is no `syncStatus.store` and no phone-clock time.
- **The bar is drawn only while someone is logged in** (Arpan, 2026-12-24). `BrandAppBar` reads the session's login status itself; logged out (the pre-login PrivacyNotice route), it draws only a see-through view as tall as the status bar, so the screen stays below the status bar and nothing on the bar can run before login.
- **The sync icon and the menu button work the same on every screen with the bar** (Arpan, 2026-12-24). The bar takes no props and wires both taps itself, from inside `core`, never from a screen or the navigator: sync runs the manual sync (`syncNow()` in `core/session/manualSync.ts`, off while the first sync runs), and the menu opens a card under the bar (Reset app, Logout, End Shift), not a drawer. *The design is built (2026-12-24); both taps work since the Home plan's C2 (2026-12-27), and the card's rows since C3 (2026-12-27): Logout asks first, Reset app starts the Reset app store (its dialogs are mounted once, in `RootNavigator`), and End Shift first checks the internet (`core/session/endShiftEntry.ts`), then opens even when the nurse holds no visit, with an empty list (Arpan, 2026-12-29; until then it toasted and asked to log out, as the legacy). Until 2026-12-27 this said each icon took an optional tap prop and the handlers were not wired yet. Until 2026-12-24 this said the menu would call `navigation.openDrawer()` once a drawer navigator exists.*
- **App-bar changes go in `core/ui/BrandAppBar` only**, so every screen picks them up at once.

**Screen body shells** (`core/ui/`, body only — no app bar inside):

| Shell | Use for | Owns |
|---|---|---|
| `ScreenLayout` | Standard content screens (e.g. Privacy Notice) | white background, gutters, scrolling (`scroll={false}` for lists / own scroller) |
| `FormScreenLayout` | Auth form screens with their own branded header (Setup, Login, Forgot Password) | the passed `header`, keyboard avoiding, scrolling |

## 4. State taxonomy (get this right on day one)

| State kind | Home | Rule |
|---|---|---|
| Clinical / domain data | **Drizzle live query over expo-sqlite** | Single source of truth; re-render from the DB. |
| Session / auth / ephemeral UI | **Zustand** | Never duplicate DB rows. |
| Online-only reads (not persisted) | **TanStack Query** (optional) | Only when not stored in the DB. |
| Form state | **react-hook-form + zod** | Per-form, never global, never `useState`. |

## 5. Rationale (why these choices)

- **Why feature-based (not layer-first)?** ~100+ screens across distinct clinical modules; grouping by feature keeps modules self-contained, mirrors the legacy package layout for a 1:1 port (§8), and lets the team work modules in parallel.
- **Why Zustand (not Redux/RTK, not Context)?** Lightest session/UI state — tiny store + hooks, no boilerplate, pure JS (New-Arch-agnostic). Redux/RTK's server-cache model would fight the **local-DB-first** design (Drizzle is already the reactive source of truth → a second cache = two sources of truth). Context re-renders poorly for hot state. Zustand is the sweet spot.
- **Why the DB is the source of truth?** Clinical data must survive offline/reload/background sync; Drizzle `useLiveQuery` gives reactive reads from SQLite, so no mirroring into Zustand (the legacy God-Activity bug).
- **Why shared packages (`@ezazi/*`)?** The doctor web app and the FHW mobile app must agree on the API contract, client config, and domain types. Sharing them as packages guarantees they can't drift — and keeps the white-label boundary consistent across *both* apps.
- **Why a single sync seam?** Legacy DAOs did their own networking scattered across the UI (its two-sync-engine mess). Here one module owns sync; features never sync directly.
- **Why RHF + zod?** Large multi-step clinical forms (legacy fragments ran ~1,200–2,000 LOC).

## 6. Boundary enforcement

**This is enforced by tooling, not by reading this doc.** `npm run lint` is the source of truth — if it passes, the import is legal.

**Live now** — `eslint-plugin-boundaries` in [`.eslintrc.cjs`](.eslintrc.cjs) declares each `core/*` and `features/*/*` folder as a layer and enforces these policies against the **feature-modular layout**:

1. A feature may import `core/*`, `@ezazi/*` and **its own folder only** — never a sibling feature's internals.
2. `core/*` must **not** import `features/*`. Dependencies flow features → core, never back.
3. Screens/components must **not** import `core/db`, `core/api` or any `features/*/data` — its own feature's included — presentation goes through a store or repository.
4. Screens are a **leaf** — only `src/navigation` may import one.
5. `core/db`, `core/api`, `core/services` and `features/*/data` must **not** depend on UI.

**`.eslintrc.cjs` also carries five `core/db` invariants** (raw uuid literals, `z.uuid()`, `db.close()`,
direct `.transaction(`, `getDb` in a repository). Those are `no-restricted-syntax`, not boundaries —
see [`DB_CONVENTIONS.md`](DB_CONVENTIONS.md) §8.

Alias (`@/*`) and relative imports are both resolved, so `../../db` cannot sneak past. **That debt is now closed** (2026-10-12): `core/session/auth.store.ts` exposes a `login()` action and `SetupScreen.tsx` calls it through the store, so no screen reaches `sessionApi` directly any more and the scoped `eslint-disable` for it is gone.

⚠️ **A boundary rule is only live while its `boundaries/elements` globs still match real folders.** They are literal paths: move a folder without updating them and the guarding policy silently stops firing while eslint still exits 0. This happened during Phase 1 and was caught only by an explicit probe. **After any folder move, probe a known-bad import and confirm it errors.**

**Package boundaries** come from the workspace graph (apps → packages, never the reverse; Turborepo's `dependsOn: ["^build"]` orders builds). Keep `turbo run typecheck lint test` green in CI.

**Per-feature isolation is now enforced** (Phase 4). The rule is written as a broad feature→feature `disallow` followed by a narrower same-feature `allow` — the plugin is **last-write-wins**, so the carve-out must come second. The `capture: ['feature']` on each element is what makes `{{from.feature}}` comparable at all. Use `{{...}}` templates, not the legacy `${...}`.

Enforcing it immediately surfaced a real violation: `HomeScreen` imported `features/auth`'s session store. That store is app-wide (navigation routes on it), so it moved to `core/session/` rather than being exempted.

## 7. Reuse / port / build-new (current branch → target)

| Action | What |
|---|---|
| ✅ **Already extracted (shared)** | `@ezazi/api-client`, `@ezazi/clinical-rules`, `@ezazi/config`, `@ezazi/types` — consume, don't duplicate |
| 🔧 **Port with structural rewrite** | **Auth screens** and existing screens — keep flows/logic, rebuild to **RHF+zod**. *"Reuse" ≠ copy verbatim.* ✅ The feature-modular structure itself is **done** (restructure Phases 0–4, 2026-09-10). |
| ✅ **Replaced (done)** | `apps/mobile/src/db` — WatermelonDB → **expo-sqlite + Drizzle** (15-table schema ported, migrations generated; landed with the SDK 57 migration) |
| ✅ **DB layer (done)** | 12 repositories behind `core/db/repositories/index.ts`, `relations()` for `with:` queries, FK + dirty-flag (`sync`) indexes, and the test suite — 22 specs under `core/db/__tests__/`. Migrations run through `migrate()` inside `ensureSchema()`, **not** `useMigrations` in `App.tsx`. Verified on device 2026-10-12. |
| 🔴 **Removed, being rebuilt** | `core/sync` — the sync module was deleted on 2026-12-02 and is being rebuilt at that path (it used to be `core/db/sync`). It runs on the first download, on the app bar's sync icon (every screen with the bar; Home's Refresh button until 2026-12-27), on the sync icon in the End Shift and Transfer Patients To headers (since 2026-12-28) and after a registration saves; logout starts one in the background, and Reset app pushes first and waits — the menu's Reset app row (`core/ui/MenuCard.tsx`, on every screen with the app bar) calls the Reset app store since the Home plan's C3 (2026-12-27), and its dialogs (`core/ui/ResetAppDialogs.tsx`) are mounted once, in `RootNavigator`, through `core/ui/ResetAppDialogsHost.tsx`. *(Until 2026-12-27 this said nothing calls the Reset app store yet.)* *(Until 2026-12-26 this said the menu is parked, `.notes/SYNC_BUILD_PLAN.md` Q30.)* *(Built 2026-12-15: steps TRIG-3 to TRIG-7, commit `6c0d7b1`. Until then this said "Nothing of it is running.")* *(Logout and Reset app built 2026-12-15: steps TRIG-8 to TRIG-10. Until then this said they do not sync yet.)* The plan is `.notes/SYNC_PLAN.md`; read it before building any part of sync. **Still to build:** `core/services` LiveKit, socket.io and the rest of RNFirebase (only `app` + `messaging` are installed, for push) (the background-task half — `monitor/`, `batteryGuard/` — is done, and so is push: `notifications/`, `fcm/`, 2026-12-30). *(Until 2026-12-30 this listed all of RNFirebase as still to build.)* |
| ✅ **Notifications + push (done 2026-12-30)** | `core/services/notifications` — the only place in JS that fires a notification (every JS type lives there; Kaveri's two Kotlin notices stay in `modules/card-alarm`; eslint keeps notify-kit inside it) — and `core/services/fcm` (Firebase push: the token upload and incoming pushes). See their READMEs. |

<!-- Superseded 2026-10-15 (Kaveri): adds `@ezazi/clinical-rules`, the new shared clinical rules package (commit 3083a9e), so mobile and web use one copy of the rules. Original text kept for reference:
| ✅ **Already extracted (shared)** | `@ezazi/api-client`, `@ezazi/config`, `@ezazi/types` — consume, don't duplicate |
-->

## 8. Legacy Android module → `apps/mobile` / `packages` mapping

| Legacy Android (`org.intelehealth.ezazi`) | New home |
|---|---|
| `loginActivity`, `setupActivity`, `splash_activity`, `ui/password` | `features/auth` |
| `HomeActivity` (post-login landing, logout menu) | `features/home` |
| `addNewPatient`, `patientDetailActivity`, `searchPatientActivity`, `ui/patient` | `features/patient` |
| `activities/admission` (`AdmissionDataActivity`) | `features/pregnancy-details` |
| `visitSummaryActivity`, `ui/visit` | `features/visit` |
| `ui/elcg` (WHO LCG), `partogram/`, `epartogramActivity` | `features/labour-care-guide` |
| `stage3/` (delivery, postpartum) | `features/postpartum` |
| `ui/prescription` | `features/prescription` |
| `ui/rtc`, `:klivekit` | `features/teleconsult` + `core/services/{livekit,socket}` |
| `database/` + DAOs | `core/db` (expo-sqlite + Drizzle) |
| `syncModule`, `optimized_sync`, `SyncDAO` | `core/sync` (moved out of `core/db/` on 2026-12-02) |
| `firebase/`, `:fcm` | `core/services/{fcm,firebase}` |
| `networkApiCalls/ApiClient` | `@ezazi/api-client` (shared) |
| `AppConstants`, whitelabel config | `@ezazi/config` (shared) |
| shared DTOs / models | `@ezazi/types` (shared) |

## 9. How to add a new feature (checklist)

1. Create `apps/mobile/src/features/<x>/{screens,components,stores,data,domain}`.
2. Put shared types in `@ezazi/types`; feature-local types + zod schemas in `domain/`. Clinical semantics stay shared (ARCHITECTURE_RULES §7).
3. New persistence: add Drizzle tables/migrations in `core/db/schema`; expose a `useLiveQuery` read.
4. Write the **repository** in `data/` (DB ⊕ `@ezazi/api-client`). Screens never call sync or an endpoint. A store never calls an endpoint, but it may start a sync through `core/sync` (`syncForeground`, `syncBackground`), and a store that saves a change to a patient calls `void syncForeground()` once after the save (Arpan, 2026-12-11).
<!-- Superseded 2026-10-22 (Kaveri): screens now use the §3.1 body shells and the navigator's header presets (shared app bar, commit e0c1511). Original steps 5 and 6 kept for reference:
5. Build screens; **RHF+zod** for forms; subscribe to live queries / Zustand.
6. Register screens in the feature's navigator; wire into the root navigator.
-->
5. Build screens inside the right body shell (§3.1), or in a root View of their own that pads its own edges (UI_CONVENTIONS §13); **RHF+zod** for forms; subscribe to live queries / Zustand.
6. Register screens in `src/navigation/RootNavigator.tsx` — inside the authenticated `Stack.Group` if they need a session. (There are no per-feature navigators yet; add one only when a feature needs its own nested stack.) App bar: inherit the group's header preset, or override with `options={brandAppBar | noHeader | ownHeader | patientAppBar | patientCaptureAppBar}` (§3.1).
7. Tests: repository, critical live query, sync reconciliation.
8. Respect boundaries: import only `core/*`, `@ezazi/*`, and this feature.
9. In `apps/mobile`: `npx tsc --noEmit && npx eslint "src/**/*.{ts,tsx}" App.tsx && npx jest`, then `npx expo-doctor`. Do not use the root `turbo run typecheck lint test` as the gate — it is red for `apps/web` reasons mobile must not fix.

**Adding a background service instead of a feature** (anything that must keep running with the app backgrounded):

1. Create `src/core/services/<name>/` with `constants.ts`, the service logic, an `index.ts` exposing `use<Name>(enabled)`, `__tests__/`, and a `README.md`.
2. Call `use<Name>(authStatus === 'authenticated')` in `App.tsx`, next to `useMonitorService` / `useBatteryGuard`. The hook's cleanup must stop everything (logout).
<!-- 2026-12-30 notifications plan: notify-kit triggers are gone and every notification lives in core/services/notifications.
3. If it uses an alarm trigger: add a branch for its trigger id to the single `onBackgroundEvent` in `index.js` — never register a second one (eslint blocks it) — and subscribe with `onForegroundEvent` in the hook as well.
-->
3. If it shows a notification: add its type to `core/services/notifications` and call that type's function (that module's README, last section). Never use `react-native-notify-kit` anywhere else (eslint blocks it in `src/` and `App.tsx`; `index.js` and `plugins/` are not linted), and never register a second `onBackgroundEvent`: the one is `registerNotificationEvents()` in `core/services/notifications/events.ts` (eslint blocks a second in `src/` and `App.tsx`; `index.js` is not linted).
4. Read ARCHITECTURE_RULES §11 first — every rule there was learned on a device.

---
_Stack & versions: [`ARCHITECTURE_RULES.md`](ARCHITECTURE_RULES.md) · Monorepo: [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md)._
