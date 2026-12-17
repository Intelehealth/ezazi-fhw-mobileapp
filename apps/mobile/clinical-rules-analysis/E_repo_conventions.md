# E — Repo conventions for a new `@ezazi/clinical-rules` package

Read-only analysis. `RN` = `origin/development_master` (HEAD 2f21aad). `WC` = the local working copy on `dev_kaveri_clinical_rules_sprint50` (HEAD 5778e2d = 2f21aad + CLAUDE.md untracked/ignored).
Code under `packages/`, `apps/` is identical between the two except that `apps/mobile/CLAUDE.md` is untracked in WC.

---

## 1. Root conventions

| File | What matters for the new package |
|---|---|
| `ARCHITECTURE.md` | Lists 3 packages (api-client, config, types) in the layout block. Rules: "apps → packages, never the reverse"; shared contracts live in `packages/*` to keep the **white-label boundary (clinical semantics identical across eZAZI/eLCG)** consistent across both apps. Claims "all workspaces extend tsconfig.base.json" — **false for mobile** (extends `expo/tsconfig.base`). New package must be added to the layout block. |
| `package.json` | `workspaces: ["apps/*","packages/*"]` → any `packages/clinical-rules/package.json` is auto-picked up. `engines.node ">=20 <21"`, `packageManager npm@10.8.2`. Root devDeps: `turbo ^2.1`, `rimraf ^6`, `typescript ^5.6` (installed 5.9.3). Scripts all `turbo run …` (`build lint typecheck test test:cov clean`). |
| `turbo.json` | `lint`, `typecheck`, `test`, `test:cov` all `dependsOn: ["^build"]` → the package's **`build` script must succeed** (it runs before any dependent's lint/typecheck/test). `build.outputs: ["dist/**", ".expo/**"]`; `test.outputs: ["coverage/**"]`. Package must expose `build`, `lint`, `typecheck`, `test`, `test:cov`, `clean`. |
| `tsconfig.base.json` | strict family + `noUnusedLocals/Parameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `moduleResolution: bundler`, **`target ES2020`, `lib ["ES2020"]` (no DOM)**, `declaration: true`. No `isolatedModules`/`verbatimModuleSyntax`. ⇒ package code must avoid ES2021+ APIs (`Array.prototype.at`, `Object.hasOwn`, `replaceAll`, `findLast`, `structuredClone`). |
| `.eslintrc.cjs` (root) | ESLint **8** legacy config, `root: true`, for `packages/*`: `eslint:recommended` + `@typescript-eslint/recommended` + `prettier`; not type-aware; `no-unused-vars` error (args `^_` ignored); `no-explicit-any` warn; override for `packages/*/src/**/*.ts(x)` bans imports of `@ezazi/mobile`, `@ezazi/web`, `**/apps/**`. `env: node, es2022`. Ignores `apps/mobile/**`, `dist/`, `coverage/`, `*.config.js/cjs`. Plugins resolve from root node_modules (hoisted from mobile devDeps: eslint 8.57.1, @typescript-eslint 7.18.0, eslint-config-prettier 9.1.2) — packages declare no eslint devDeps (existing, fragile convention). |
| `.github/workflows/mobile-ci.yml` | PR paths: `apps/mobile/**`, `packages/**`, `package.json`, `turbo.json`; push to `main`, `dev_kaveri_sprint45_revamp`. Node 20, `cache: npm`, **`npm ci`**, then `npx turbo run typecheck lint test --filter=./apps/mobile...`. |
| `.github/workflows/web-ci.yml` | PR paths: `apps/web/**`, `packages/**`, root json, itself. Node 20, `npm install`, `turbo run typecheck lint test build --filter=./apps/web...`. |
| `.github/workflows/web-deploy.yml` | **Push to `development_master` touching `packages/**` triggers a production web Docker build + deploy.** Merging the new package to development_master will redeploy web even if web doesn't use it. |
| Path filters | `packages/**` already covers the new package in all three workflows — **no filter change needed**. BUT turbo filters are `./apps/mobile...` / `./apps/web...` (app + its deps): the package is only typechecked/linted/tested in CI **once an app lists it as a dependency**. Add `"@ezazi/clinical-rules": "*"` to `apps/mobile/package.json` in the same PR, or CI never runs the package's tests. |
| Prettier | **No root prettier config.** `apps/mobile/.prettierrc`: `semi, singleQuote, trailingComma "all", printWidth 100, tabWidth 2, arrowParens always`. `apps/web/.prettierrc`: `trailingComma "es5", printWidth 80, arrowParens "avoid"`. Existing package code matches the **mobile** style (single quotes, lines >80, trailing commas all). No package has a `format` script. |
| EditorConfig | Only `apps/mobile/.editorconfig` (2-space, LF, utf-8, final newline). None at root. |
| `.nvmrc` | `apps/mobile/.nvmrc` = `20`. Local node v20.20.2. |
| Commit/PR conventions | Not documented in a file. History: Kaveri uses Conventional Commits with scope (`feat(mobile): …`, `docs(mobile): …`, `fix(mobile): …`, `test(mobile): …`); other devs use ticket ids (`EZ-1200`) or free text. Suggest `feat(clinical-rules): …`. User memory: no Claude co-author/attribution lines. Plan (`apps/mobile/LABOUR_CARD_GENERATION_PLAN.md`) mandates one commit per phase, green checks each phase. |
| `.gitignore` (root) | Ignores `node_modules/`, `.turbo/`, `dist/`, `*.tsbuildinfo`, `coverage/`. `package-lock.json` is **tracked** (since 6f2102a). |

### Lockfile / install hazards (affect adding any package)
- `package-lock.json` (development_master) **already contains a stale `packages/clinical-rules` entry** (`"extraneous": true`, devDeps typescript/vitest ^2.1.0) from the WIP prototype, but no `node_modules/@ezazi/clinical-rules` link.
- The lockfile is **out of sync with `apps/web/package.json`**: web declares `react-toastify` and `react-international-phone`; the lockfile has neither. Commit b94d612 "update package-lock.json for web dependencies" (+33 lines) was reverted in 5778e2d. ⇒ `npm ci` (mobile-ci) is very likely failing today, and regenerating the lockfile for the new package will also pull those web entries in (a change the mobile docs say needs coordination). Decide with the web dev before touching the lockfile.
- WC has an ignored leftover dir `packages/clinical-rules/` containing only `node_modules/` (vitest 2.1.9, vite 5.4.21) and `.turbo/` logs (the prototype's 13 tests passed). Creating the package there will reuse that stale `node_modules`; delete it first (user action) for a clean install.
- `apps/web/Dockerfile` COPYs each package's `package.json` explicitly before `npm install`. If web ever depends on `@ezazi/clinical-rules`, the Dockerfile needs `COPY packages/clinical-rules/package.json …` — that is an `apps/web` change (mobile CLAUDE.md: never touch apps/web → web dev must do it). Its comment also wrongly says package-lock is gitignored.

---

## 2. Existing shared packages

### package.json shape (identical across api-client / config / types)
```json
{ "name": "@ezazi/<x>", "version": "0.1.0", "private": true,
  "main": "src/index.ts", "types": "src/index.ts",
  "scripts": { "build": "tsc -p tsconfig.json", "lint": "eslint \"src/**/*.ts\"",
    "typecheck": "tsc --noEmit", "test": "vitest run", "test:cov": "vitest run --coverage",
    "clean": "rimraf dist" },
  "devDependencies": { "typescript": "^5.6.0", "vitest": "^2.1.0" } }
```
- No `exports` map, no `type: "module"`, no `files`, no `sideEffects`, no README in any package.
- `config` uses `vitest run --passWithNoTests` for `test` (has no tests); `types` uses `echo 'no tests — type-only package'`.
- Runtime deps: only api-client (`axios ^1.7.7`).
- **Consumers read `src/index.ts` directly (raw TS)** — `dist/` is built by turbo (`^build`) but nothing reads it. Confirmed: mobile Metro/babel, mobile jest, web Vite, web vitest, and both apps' `tsc` all resolve `node_modules/@ezazi/<x>` (symlink → `packages/<x>`) → `main: src/index.ts`. The web Dockerfile comment states this explicitly.

### tsconfig (identical for all three)
```json
{ "extends": "../../tsconfig.base.json",
  "compilerOptions": { "outDir": "dist", "rootDir": "src", "module": "ESNext",
    "moduleResolution": "bundler", "declaration": true },
  "include": ["src/**/*"] }
```
Note: `include` covers `__tests__`, so `build` emits compiled tests into `dist/__tests__` (harmless wart).

### Tests
- vitest, no `vitest.config.*` (defaults: node env, `**/*.{test,spec}.?(c|m)[jt]s?(x)`).
- Layout: `src/<area>/__tests__/<Module>.test.ts` next to the code (api-client: `client/__tests__`, `errors/__tests__`, `result/__tests__`). Explicit `import { describe, it, expect } from 'vitest'` (no globals). Section dividers `// ── Construction ───…` inside `describe`.
- api-client: 4 files / 35 tests pass locally (vitest 2.1.9).

### Code style
- Files: camelCase for function modules (`createApiClient.ts`, `mapAxiosError.ts`, `interceptors.ts`), PascalCase for class/type-centric modules (`ApiError.ts`, `ApiResult.ts`), `*.types.ts` for type files (`config.types.ts`; config uses kebab `client-config.types.ts`). Mobile app uses camelCase + `.types.ts` / `.schema.ts` / `.store.ts` suffixes.
- Barrel `src/index.ts` with **explicit named re-exports**, values and `export type { … }` separated, grouped by sub-area (no `export *`).
- Union string types instead of enums (`type ApiErrorKind = 'network' | …`), `readonly` fields, small pure functions, `function` declarations for exports.
- Comment density: file-level JSDoc block explaining purpose/why and provenance ("Ported verbatim from apps/mobile/…"), one-line `/** … */` on non-obvious exports, inline why-comments. Not every export has JSDoc.
- Single quotes, semicolons, trailing commas, ~100-col lines.

### How apps consume packages
**apps/mobile**
- `package.json` deps: `"@ezazi/api-client": "*"`, `"@ezazi/config": "*"`, `"@ezazi/types": "*"` (only api-client actually imported in `src`).
- `metro.config.js`: `watchFolders = [<root>/packages]` (only packages/, deliberately), `nodeModulesPaths` = app + root node_modules, `disableHierarchicalLookup = true`, `sourceExts += 'sql'`, blockList for android/ios build dirs. New package is watched automatically.
- `babel.config.js`: `babel-preset-expo`, `inline-import` (.sql), `module-resolver` alias **`@` → `./src` (apps/mobile/src)**. This project-wide config also transforms package files ⇒ **a package must never use the `@/` alias** (it would resolve into apps/mobile/src). Relative imports only.
- `jest.config.js`: preset `jest-expo`, `moduleNameMapper '^@/(.*)$' → <rootDir>/src/$1` (same hazard), `transformIgnorePatterns` only matters for node_modules paths; workspace packages resolve via realpath to `packages/…` (outside node_modules) so they are transformed by babel-jest automatically. No config change needed (proven by `core/api/__tests__/client.test.ts` importing `@ezazi/api-client`).
- `tsconfig.json`: extends `expo/tsconfig.base` (`lib ["DOM","ESNext"]`, `module preserve`, `target ESNext`, `customConditions ["react-native"]`, `moduleResolution bundler`), plus strict flags, `paths {"@/*": ["src/*"]}`, `types ["jest"]`. No path mapping for `@ezazi/*` — resolved through node_modules symlink. Mobile `tsc` typechecks the package's source files reachable from imports (with mobile's options).
- `.eslintrc.cjs` boundaries: elements are only `src/features/*/{screens,components,stores,data,domain}`, `src/core/{session,api,db,services,config,ui,i18n,utils}`, `src/navigation`, `src/types`; `default: 'allow'`. An `@ezazi/*` import is not an element ⇒ **allowed from `core/services` and from features** (same as existing `@ezazi/api-client` imports in `core/api` and `features/auth/stores`). This is precisely why the plan (D1) puts rules in a package: `core/services` may not import `features/*` (boundary rule "core must not import features").

**apps/web**
- `package.json` (`"type": "module"`) deps `@ezazi/api-client|config|types: "*"`.
- `vite.config.ts`: alias `@` → `apps/web/src` (same alias hazard), `dedupe react/react-dom`. Linked workspace packages are source-transformed by esbuild (not pre-bundled).
- `vitest.config.ts`: jsdom, globals, `server.deps.inline` list for React libs; workspace packages are inlined by default (outside node_modules).
- `tsconfig.json`: extends base; `lib ES2020 + DOM`, `module ESNext`, `jsx react-jsx`, `noEmit`, `types ["vite/client"]`, `paths @/*`. No `isolatedModules`/`verbatimModuleSyntax` set, but esbuild transpiles per-file.
- `eslint.config.js`: ESLint **9** flat config (typescript-eslint 8), only lints `apps/web/src`; does not lint packages.

### What a new package must do to be consumable by both
1. `packages/clinical-rules/package.json` with `main` + `types` = `src/index.ts` (same as siblings). No build step is needed by consumers; keep `build: tsc -p tsconfig.json` because turbo `^build` requires it.
2. Relative imports only (no `@/`), no path aliases.
3. ES2020-safe syntax/APIs; no `enum`/`const enum` (per-file transpilers), use `as const` objects + unions; `export type` for type-only re-exports.
4. Zero React / RN / DOM / Node-builtin usage (web runs it in the browser, mobile in Hermes).
5. Add `"@ezazi/clinical-rules": "*"` to `apps/mobile/package.json` (and to `apps/web/package.json` + Dockerfile only when web needs it — web dev's call).
6. Regenerate the lockfile (see hazard above).
7. Optional `exports` map: Metro (SDK 57 has package-exports enabled), jest 29, Vite and TS-bundler all honor it, but none of the siblings use one; if added use `{ ".": { "types": "./src/index.ts", "default": "./src/index.ts" } }`. Recommendation: stay with sibling convention (main/types only) for consistency.

### Known pre-existing failures (verified state)
- **`@ezazi/config#test` "No test files found"**: on development_master the `test` script already has `--passWithNoTests` and the turbo log shows "No test files found, exiting with code 0" — the CLAUDE.md claim (exits 1) is stale for `test`. `test:cov` (`vitest run --coverage`) has no `--passWithNoTests`.
- **`test:cov` is broken for every vitest package**: packages run vitest **2.1.9** (nested in `packages/*/node_modules`), but `@vitest/coverage-v8` **3.2.7** is hoisted at root (from web). Running `vitest run --coverage` in api-client → `TypeError: ctx.getRootProject is not a function`. A new package copying `vitest ^2.1.0` inherits this.
- **`@ezazi/web#typecheck`**: CLAUDE.md says "duplicate vite (root vs apps/web/node_modules)". In WC today `apps/web/node_modules` has no vite (root vite 7.3.6 only); web `tsc --noEmit` instead fails on missing `react-toastify` / `react-international-phone` (not installed because the lockfile lacks them) plus resulting implicit-any errors. Either way: pre-existing, web-owned, not to be fixed in this work.
- mobile CLAUDE.md verification command: `cd apps/mobile && npx tsc --noEmit && npx eslint "src/**/*.{ts,tsx}" App.tsx && npx jest`. For the package: `cd packages/clinical-rules && npx tsc --noEmit && npx eslint "src/**/*.ts" && npx vitest run`.

---

## 3. apps/mobile rules relevant to clinical rules

- `apps/mobile/CLAUDE.md` (devmaster; untracked in WC): mobile must consume packages, never re-implement; **never touch apps/web**; **"`packages/*` is shared with web — changing a package IS changing web. Additive and non-breaking (adding a test, a new export) is fine. Changing/removing an existing export, signature or dependency … stop and ask first."** A brand-new package is additive. Tripwire 1: `z.guid()` never `z.uuid()`. Tripwires 11–15 (background alarms). Placement: features may import `core/*`, `@ezazi/*`, own folder.
- `ARCHITECTURE_RULES.md`:
  - Scope: shared packages "owned cross-app … change them only deliberately and in coordination".
  - §3: every runtime dep must be listed in the manifest tables; zod pinned `^4.5` "zod v4 not v3"; dayjs `^1.11` + nepali-date-converter for calendar. If the package adds a runtime dep, docs need a row.
  - §6: `uuid` PK, `sync`/`voided` columns; `z.guid()`.
  - **§7 White-label boundary: MUST be identical across all clients — "clinical rules & concept UUIDs, DB schema, sync payload…, validation logic, domain algorithms (risk scores, partograph/LCG, delivery/postpartum)" — shared code, never a per-client branch. "Clinical meaning goes in shared code, never a client config."** ⇒ the package must not read `@ezazi/config` client entries or accept per-client thresholds.
  - §9: no packages → apps dependency.
  - §10/§11: "Production intervals and the clinical evaluation (`@ezazi/clinical-rules`) are not wired yet" — the package name is already referenced in the docs.
- `MOBILE_STACK.md`: §2 layout lists only three packages (needs a row); §3 says Domain layer = `features/*/domain` + `@ezazi/types` "real logic (partograph, risk scores, LCG)"; §8 maps Android `ui/elcg`, `partogram/`, `epartogramActivity` → `features/labour-care-guide`; §2.1 says monitor "belongs to no single feature — `features/labour-care-guide` will *read* its results". §9 "Clinical semantics stay shared (ARCHITECTURE_RULES §7)".
- `README.md`, `RESTRUCTURE_PLAN.md`: nothing about clinical rules/partogram/stage.
- `core/services/monitor/README.md`: "No clinical evaluation yet — wire `@ezazi/clinical-rules` on the backbone tick"; test cadence 1 min; claims production should switch to 15/30-min `IntervalTrigger` (the plan's F3 says that's wrong: Android scans every 1 min).
- `.eslintrc.cjs` boundaries → `@ezazi/clinical-rules` imports allowed from `core/services/*` and `features/*/*` (see §2).

---

## 4. Current RN code the package would serve / overlap

### `core/db/schema.ts`
15 tables, all TEXT except `issubmitted`, `retired`, `userCredentials.id`. Relevant: `tbl_visit` (startdate, enddate, isdownloaded, issubmitted), `tbl_visit_attribute`, `tbl_encounter` (`encounter_time` TEXT, `encounter_type_uuid`, `privacynotice_value`), `tbl_obs` (`conceptuuid`, `value`, `created_date`), `tbl_uuid_dictionary (uuid PK, name)`. No labour-specific tables; no indexes (reverted). Times are strings (Android format `yyyy-MM-dd HH:mm:ss` UTC per plan D4).

### `core/db/seeds/uuidDictionary.ts` (exact Android `uuidInsert()` copy; `seedUuidDictionary()` is **not called anywhere**)
Non-labour names: CURRENTCOMPLAINT, PHYSICAL_EXAMINATION, HEIGHT, WEIGHT, PULSE, SYSTOLIC_BP, DIASTOLIC_BP, TEMPERATURE, RESPIRATORY, SPO2, RHK_MEDICAL_HISTORY_BLURB, FOLLOW_UP_VISIT, EMERGENCY, TELEMEDICINE_DIAGNOSIS, JSV_MEDICATIONS, MEDICAL_ADVICE, REQUESTED_TESTS, ADDITIONAL_COMMENTS, SON_WIFE_DAUGHTER (35c3afdd-… — plan says Android reuses this uuid as `MISSED_ENCOUNTER`), OCCUPATION; encounter types ENCOUNTER_ADULTINITIAL 8d5b27bc-c2cc-11de-8d13-0010c6dffd0f, ENCOUNTER_VITALS 67a71486-1a54-468f-ac3e-7091a9a79584, ENCOUNTER_VISIT_NOTE d7151f82-c1f3-4152-a605-2f9ea7414a79, ENCOUNTER_PATIENT_EXIT_SURVEY 629a9d0b-48eb-405e-953d-a5964c88dc30; identifiers/attributes (OPENMRS_ID, PHONE_NUMBER, CASTE, EDUCATION_LEVEL, ECONOMIC_STATUS, SON_WIFE_DAUGHTER, OCCUPATION, HEALTH_CENTER); VISIT_TELEMEDICINE, RATING, COMMENTS.

Labour entries:
| Name | UUID |
|---|---|
| Stage1_Hour1_1 | ee560d18-34a1-4ad8-87c8-98aed99c663d |
| Stage1_Hour1_2 | a367b296-601f-474b-afa4-c6989ef43f77 |
| Stage1_Hour2_1 | f540fdfb-9ad5-4b44-ae35-b941863b3439 |
| Stage1_Hour2_2 | ae69e6f0-7bf4-4981-8742-c59ad0040630 |
| Stage1_Hour3_1 | b89a6a89-a61d-4416-ae3e-ec527db3607a |
| Stage1_Hour3_2 | ec2a1d58-c6f8-4aca-a182-e986d1cf6f15 |
| Stage1_Hour4_1 | 62bc5735-ea58-4a6d-b818-11de18134f55 |
| Stage1_Hour4_2 | c20ab5de-b694-483b-bd31-2a0d84ffe32d |
| Stage1_Hour5_1 | 0b52a5ba-63dd-432f-9dec-856e4bb1e2f8 |
| Stage1_Hour5_2 | 6be7c08e-1c99-4c25-826e-ce0fd4819b25 |
| Stage1_Hour6_1 | 6730fd1e-82d7-4d2f-98c7-c5798edfd20e |
| Stage1_Hour6_2 | ea1bbd4a-5e59-4124-bd0f-aefe7095abaf |
| Stage1_Hour7_1 | 769c612f-88d7-4d23-8288-4c8bb107cbd1 |
| Stage1_Hour7_2 | 9e3b1576-726f-4963-9d7e-9a8b543273c1 |
| Stage1_Hour8_1 | 4e947877-1dde-4c5e-bf0b-7c26995a7966 |
| Stage1_Hour8_2 | 92d6cc84-a720-4106-8519-f474c4a7cca9 |
| Stage1_Hour9_1 | f3641f3f-a83e-47c7-b734-e11be3998836 |
| Stage1_Hour9_2 | b8611dbb-5ea4-4839-a6a4-d33e5866d087 |
| Stage1_Hour10_1 | e91e88fe-6282-42c5-93fe-2646b995983d |
| Stage1_Hour10_2 | 596207d9-0d7a-4835-bdd2-3f2c9f8c34be |
| Stage1_Hour11_1 | dd9612ad-6781-41ee-8579-180b99be87dd |
| Stage1_Hour11_2 | 736ec5de-d780-4e34-a1cb-2de28702b0de |
| Stage1_Hour12_1 | 03ecf7c8-0750-4916-9c2d-466509ae28e7 |
| Stage1_Hour12_2 | 9d83f930-6d7f-4cbb-8bfc-b5ef34b2f584 |
| Stage1_Hour13_1 | 4084c5f1-09e8-403f-b09c-7b2fe99b23e7 |
| Stage1_Hour13_2 | 2cf6fe27-1ee1-4ecd-bf88-fff8c4aeda68 |
| Stage1_Hour14_1 | c6d5a64a-14df-4566-9af1-183f6631b5ef |
| Stage1_Hour14_2 | 1acfc60a-8051-4849-aa89-e0a432b56189 |
| Stage1_Hour15_1 | e9da98fd-6348-4cb3-8a8e-b7c2c17296ef |
| Stage1_Hour15_2 | bee652b3-432a-4488-a34e-00e09d6f6103 |
| Stage2_Hour1_1 | 558cc1b8-c352-4b27-9ec2-131fc19c26f0 |
| Stage2_Hour1_2 | 91a68b35-fc73-455d-9841-e0d2d726a973 |
| Stage2_Hour1_3 | 49cb3bd8-26b3-47f8-b6da-743dbbf1a2db |
| Stage2_Hour1_4 | 4911f731-0c60-406a-bad5-d76f133ad535 |
| Stage2_Hour2_1 | 402ab3f5-9e79-4e1c-bb51-4126cc3d10c0 |
| Stage2_Hour2_2 | 93d8e600-1bd4-4ab4-a57b-b615eb96f05e |
| Stage2_Hour2_3 | 79d6bb12-e6d7-4d26-9641-405a88fbf57a |
| Stage2_Hour2_4 | 88e2c40f-996b-4031-8550-ad59f192ffee |
| Stage2_Hour3_1 | 0f4249c5-aa59-4d16-8b94-9b6ecf8dcbf7 |
| Stage2_Hour3_2 | 76bdffcb-fd80-486c-9295-9dd874e88512 |
| Stage2_Hour3_3 | 8800c3d1-7213-4498-87df-a8cb857a4064 |
| Stage2_Hour3_4 | d623832d-ea49-42e3-a33d-223407cfc1ce |
| Stage2_Hour4_1 | b78b613b-daee-4ae6-92b0-cb1951afffe8 |
| Stage2_Hour4_2 | 19365146-6bcd-4c79-9ebe-b12395d3e34c |
| Stage2_Hour4_3 | c1ee353f-80ff-4e7b-a1d0-6b0fbed2bea9 |
| Stage2_Hour4_4 | f5900299-989c-450c-8b7f-7ce8dc213210 |
| Stage2_Hour5_1 | c9f20f1c-bf9f-4dd4-a009-bac9efffd5b4 |
| Stage2_Hour5_2 | ada81344-4a25-4b9b-9f63-7602673194e4 |
| Stage2_Hour5_3 | 5a58c6dc-f009-4adc-a650-5a435799bc84 |
| Stage2_Hour5_4 | 081e0959-ce88-414d-b4be-f6c1593395aa |
| Encounter Status | d1fb190a-9ebb-448f-8d61-dfeeb20fd931 (plan: concept `ENCOUNTER_TYPE`, obs value `NORMAL`) |
| LCG_SOS | 6ce3e2eb-35d4-4aa2-aa77-6d1d3b3f524a |
| Stage3_Hour1_1 | e58b22d1-b09e-4cda-b05c-a45d1e63d390 |
| Stage3_Hour1_2 | 2c112cc2-3922-400e-9dd9-11b27fc76404 |
| Stage3_Hour1_3 | 83ddb485-4d99-4efa-b7c9-8a2aab14c868 |
| Stage3_Hour1_4 | 45d3680e-b368-4a05-8ae5-e0baa31b1973 |
| Stage3_Hour2_1 | 3d71ad42-7b6e-4687-b096-f0dd89e84647 |
| Stage3_Hour2_2 | 3b3960f4-c9d2-4d41-aed9-f376312fc33e |
| Stage3_Hour3_1 | 0ca40a73-3581-47ae-9cb2-0c6cde17158e |
| Stage3_Hour4_1 | 746e8cc9-e8e8-4055-87a2-2687888cf7f8 ⚠ plan F1: Android uses `…2687888c7f88` |
| DELIVERY_OUTCOME_STAGE3 | c5f95c0f-a499-4792-9ee0-ff138d8df425 |

Counts: Stage1 30 (15 h × 2), Stage2 20 (5 h × 4), Stage3 (= UI Stage 4) 8 (4+2+1+1). Names NOT in the seed but used by Android per the plan: `VISIT_COMPLETE`, `ENCOUNTER_ADMISSION`, `MISSED_ENCOUNTER`, `SOS_STAGE_HOUR`, `DECISION_PENDING`, `VISIT_RISK`.

### `core/services/monitor/**`
- `constants.ts`: channel/notification ids, `MONITOR_TICK_INTERVAL_MS = 5_000`, `MONITOR_TRIGGER_INTERVAL_MINUTES = 1` (test), AsyncStorage keys. Comments hardcode "30/15-min Stage 1/2 intervals" (clinical numbers in prose only).
- `backboneTrigger.ts`: self-rearming `TimestampTrigger` with `SET_EXACT_AND_ALLOW_WHILE_IDLE`; `handleTriggerDelivered()` only records tick count + ISO `lastTickAt` and re-arms — the natural hook point for `decide(...)` from the package.
- No clinical logic yet.

### `features/labour-care-guide/**` (UI only, mock data)
- `domain/timeline.types.ts`: `LabourStage = 'stage1' | 'stage2' | 'delivery' | 'earlyPostpartum'` (4 UI stages; `LABOUR_STAGES` array); `CheckpointStatus = 'completed' | 'missed' | 'dueNow' | 'upcoming'`; `TimelineCheckpoint { id; scheduledAt: string (ISO); status; recordedAt?: string }`; `PatientSummary { id; name; ezId; ageYears; gravidaLabel }`.
- `domain/timeline.mock.ts`: 4 checkpoints at −90/−60/−30/+30 min (ISO strings, 30-min spacing implied).
- `screens/TimelineScreen.tsx`: params `{patient?, checkpoints?, activeStage?}` (default `'stage1'`); SOS/Chat/Video/Rx/End-stage handlers are `logger.debug` stubs.
- `components/StageProgressBar.tsx`: 4-step stepper from `LABOUR_STAGES`, i18n `timeline.stages.<stage>`.
- `components/TimelineCheckpointCard.tsx`: status→color map (`completed` success, `missed` error, `dueNow` primary, `upcoming` border); local `formatTime/formatDate` via `new Date(iso).toLocale…`, `minutesUntil(iso)` — **will misparse Android `yyyy-MM-dd HH:mm:ss` UTC strings** (Hermes/V8 treat space-separated no-`Z` strings as local or NaN).
- `navigation/types.ts` imports these feature types for the `Timeline` route.
- The UI's "status" is derived per card; Android semantics (plan): only latest card writable; older card without obs → missed; `upcoming` has no Android encounter (rolling schedule) — package should expose `nextCardDueAt(latestName, latestTime)` for that row.

### `core/utils/calendar.ts`
`dayjs` + `nepali-date-converter`; `formatDate(date, system?)` (AD `DD MMM YYYY` / BS `DD MMMM YYYY`), `bsStringToAd`. Depends on `clientConfig` (per-client calendar) — presentation only, must stay in the app. No UTC/`yyyy-MM-dd HH:mm:ss` helpers exist anywhere.

### i18n
`core/i18n/locales/en.json` has a `timeline` block: `stages.{stage1,stage2,delivery,earlyPostpartum}`, `status.{completed,missed,dueNow,upcoming}`, checkpoint bodies, `actions.sos`, `endStage: "End First Stage"`, a11y labels. `hi.json`, `ne.json` are `{}`. `permissions.notificationsReason` mentions prolonged-labour alerts. No partogram field labels. ⇒ labels stay in apps; the package should export stable keys/ids (stage ids, status ids, card names), never display strings.

### Other overlaps
- `core/config/config.types.ts` FeatureFlags: `partographSection`, `fetalHeartRateSection`, `contractionMonitoring`, `riskAssessmentSection`, `stage3Features`, `postpartumMonitoring` … — remote, presentational gating only (must not alter clinical rules).
- `core/config/theme.ts`: `riskLow/riskModerate/riskHigh` colors (PRD IHRDMP-593) — app-side mapping for any alert level the package emits.

### Hardcoded in the app that should move into the package
1. Stage card name sequences + intervals (only in comments today: "30/15-min"), stage limits (30/20/8 cards), Stage-4 hour-based intervals → package.
2. Labour encounter-type names (and optionally their uuids — the seed is the current single source; plan D5 keeps lookup by name in `tbl_uuid_dictionary`; ARCHITECTURE_RULES §7 says concept UUIDs are shared/identical → candidate to export a `LABOUR_ENCOUNTER_TYPES` name→uuid constant that the seed imports; decide).
3. Excluded "latest card" types (`VISIT_COMPLETE`, `LCG_SOS`, `ENCOUNTER_ADMISSION`).
4. Stage id model + mapping Android `Stage3_*` → UI stage 4, "current stage = highest Stage<N> among encounters".
5. Card-status derivation (completed/missed/dueNow/upcoming) from encounter + obs presence.
6. UTC `yyyy-MM-dd HH:mm:ss` parse/format + floor-minute diff.
Keep in app: notification text/channels, i18n labels, colors, BS/AD display formatting, DB access.

---

## 5. apps/web

- No partogram/LCG/timeline page yet. `routes/paths.ts` declares `DASHBOARD_ELCG: '/dashboard/elcg'` (`/:visitUuid`) — route not implemented ("that partogram detail route doesn't exist in this app yet", `dashboard.component.tsx:48`). `useOpenPatientVisit` navigates there.
- `modules/dashboard/dashboard.types.ts`: `VisitStage = 1 | 2 | 3`; `VisitRow { stage, alertCount, cervixPlotX, descentPlotO, alarmingReadings: {key, value}[], inLabourDuration?: string ('3h 20m'), dateTimeOfBirth?, birthOutcome?, completeReason?, outOfTimeReason?, referTypeOtherReason? }`. Data is static mock (`dashboard.mock-data.ts`, e.g. alarming readings "Baseline FHR 168", "Systolic BP 148").
- `components/dashboard/visit-table.component.tsx`: hardcoded English "Stage {row.stage}", "No. of Alerts"; `alert-count-badge.component.tsx` (red triangle ≥1, green circle 0).
- No SOS, encounter, obs, concept-uuid usage; `services/patient.service.ts` only fetches `/patient` and `/visit?v=full`. No date library (native `Date`, e.g. `utils/age.ts`). zod **3.25.76** (nested `apps/web/node_modules/zod`).
- What web would need (read-only): current stage from a visit's encounter names (`Stage<N>` → display stage), stage numbering mapping, labour duration since Stage-1 start, decision-pending/out-of-time semantics, alert thresholds for "alarming readings" (FHR, BP, …) when those rules are ported, card naming/order for the LCG grid, UTC time parsing. All pure functions over plain strings/numbers.
- **Stage-model conflict**: web `VisitStage 1|2|3` vs mobile UI `'stage1'|'stage2'|'delivery'|'earlyPostpartum'` vs Android card prefixes `Stage1/2/3` (Stage3 = UI Stage 4) vs WIP `1|2`. The package must define one canonical stage id plus explicit mappings; neither app's type can be imported into the package.
- Web toolchain constraints on package source: lib ES2020+DOM, target ES2020, ESM (`type: module` app), esbuild per-file transpile (avoid `const enum`, namespace merging, type-only re-exports without `export type`), alias `@` = web src (no aliases in package). Web's ESLint 9 does not lint packages.

---

## 6. WIP prototype (branch `backup/bg-service-and-engine-wip`, 4dee2d5)

Files: `packages/clinical-rules/{package.json,tsconfig.json}`, `src/{index,types,stageIntervals,prolongedLabour,stage1Progress}.ts`, `src/__tests__/{stageIntervals,prolongedLabour,stage1Progress}.test.ts` (13 tests, passed under vitest 2.1.9 per stale `.turbo` log). Consumer: `apps/mobile/src/features/visit/data/stage1TestEngine.ts` (debug, fake `Stage1Test` encounter type, `test-` uuids, ISO times).

API:
- `type LabourStage = 1 | 2`; `type Parity = 'nulliparous' | 'multiparous'`
- `STAGE_OBSERVATION_INTERVAL_MINUTES = {1: 30, 2: 15}`; `isObservationDue({stage, lastObservationAt: Date, now: Date})` (fractional minutes `>=`)
- `PROLONGED_LABOUR_THRESHOLD_HOURS = {nulliparous: {1: 12, 2: 3}, multiparous: {1: 10, 2: 2}}`; `isProlongedLabour({parity, stage, elapsedHours})`
- `STAGE1_TOTAL_DURATION_MINUTES = 900`, `STAGE1_MAX_CARDS = 30`, `getStage1CardNumber(elapsedMinutes)` (elapsed-time based), `isStage1Complete(cardNumber)` (count based)

Keep:
- package.json/tsconfig shape (identical to siblings — correct convention), barrel with comment pointing at ARCHITECTURE_RULES §7, pure-function style, "expose the raw table" tests pattern, boundary-value tests.
Discard / change:
- Parity-based prolonged-labour thresholds — not in Android's card generator (plan F4).
- Count/elapsed-based Stage 1 progress and limit — Android derives everything from the **latest card's name** (`Stage1_HourH_C`) and its time; rolling schedule, no backfill; limit = last card name, after which `DECISION_PENDING`.
- `Date` objects in API — Android stores/compares `yyyy-MM-dd HH:mm:ss` UTC strings; take strings (or epoch ms) and parse explicitly with `Date.UTC`.
- Fractional minutes — Android uses `floor` minutes; also needs the pre-sync minute (`interval − 1`).
- `LabourStage = 1 | 2` — missing Stage 4 (`Stage3_*`) and delivery; name collides with mobile's `LabourStage` string union.
- Tests in `src/__tests__/` flat — acceptable, but siblings co-locate `__tests__` per sub-area.
- `vitest ^2.1.0` → inherits the broken `test:cov` (see §2).

---

## 7. Constraints & recommendations

- **Zero runtime dependencies.** dayjs is mobile-only (only `core/utils/calendar.ts`, hoisted 1.11.23 at root) and web has no date lib; UTC `yyyy-MM-dd HH:mm:ss` parse/format is ~20 lines with a regex + `Date.UTC`/`getUTC*`. Never use `new Date(str)` / `Date.parse` on that format (engine-dependent; Hermes vs V8 differ, local-vs-UTC bug in browsers). Accept `now` as a parameter (epoch ms or the same string) for pure, testable functions.
- **No zod in the package.** Mobile = zod 4.6.1 (root), web = zod 3.25.76 (nested). A package importing `zod` resolves from `packages/clinical-rules` → root → zod 4 even inside web's bundle (second zod copy; schema objects incompatible with web's v3 `z`). If validation is ever needed, export plain predicate functions; apps wrap them in their own zod. If zod must be used: v4 with `z.guid()` (never `z.uuid()`), declared as a `peerDependency`, and coordinate with web.
- No React / RN / DOM / Node built-ins; no `console`; no i18n strings; no `@ezazi/config` (white-label: rules identical across clients). May import `@ezazi/types` if shared shapes are needed (types only).
- Module format: raw TS source (`main`/`types` → `src/index.ts`), ESM syntax, no `type: "module"` needed (siblings don't set it; consumers transpile). `build` stays `tsc -p tsconfig.json` to `dist/` for turbo only.
- `exports` map: optional; siblings don't have one. Prefer consistency (none). If added, include `types` + `default` pointing at `src/index.ts`.
- tsconfig: copy siblings; optionally add `"isolatedModules": true` (and/or `verbatimModuleSyntax`) as an additive guard since both apps transpile per-file — additive, doesn't change base.
- Tests: vitest (sibling convention), `src/<area>/__tests__/*.test.ts`, explicit imports from `vitest`. Version choice conflict: siblings `^2.1.0` (installed 2.1.9) vs web `^3.2.4` + hoisted `@vitest/coverage-v8` 3.2.7 → `test:cov` crashes on vitest 2. Options: (a) copy `^2.1.0` and accept broken `test:cov` like siblings; (b) use `vitest ^3.2.4` (then it dedupes to root 3.2.7 and `--coverage` works, root vite 7 requires Node ≥20.19 — OK on Node 20.20) — deviates from siblings but fixes coverage for this package only; adding `@vitest/coverage-v8` to its devDeps would make it explicit. Recommend (b) if coverage gating is wanted (clinical logic), else (a). Either way, flag to the team.
- Coverage: no thresholds anywhere in repo (web explicitly defers the decision). For clinical rules a per-package threshold in a `vitest.config.ts` is reasonable but would be the first in the repo.
- Lint: root `.eslintrc.cjs` covers it automatically (`lint: eslint "src/**/*.ts"`); boundary override already forbids importing apps.
- Docs to update when landing (additive): `ARCHITECTURE.md` layout block, `apps/mobile/MOBILE_STACK.md` §2/§7, `ARCHITECTURE_RULES.md` §2 shared-packages list + §10/§11, monitor README "Known gaps" + the IntervalTrigger note (plan F3), a package README (none of the siblings have one; optional).
- Toolchain conflicts summary:
  1. ESLint 8 legacy (root/mobile/packages) vs ESLint 9 flat (web).
  2. vitest 2.1.9 (packages) vs 3.2.7 (web/root) + coverage-v8 3.2.7 hoisted → package `test:cov` broken.
  3. zod 4 (mobile/root) vs zod 3 (web).
  4. Prettier: mobile (100 cols, trailing all, arrowParens always) vs web (80 cols, es5, avoid); no root config — packages follow mobile style.
  5. TS libs: package base ES2020 no DOM; web ES2020+DOM; mobile ESNext+DOM — package's own typecheck is the strictest gate; write to it.
  6. `@` alias means different roots in mobile (babel + jest) and web (vite) — package must use relative imports.
  7. jest (mobile) vs vitest (packages/web) — package tests run only under vitest; mobile jest only executes package code transitively through app tests.
  8. Stage model mismatch (web 1|2|3, mobile 4 string stages, Android Stage1/2/3 names).
  9. Lockfile out of sync with web + stale `packages/clinical-rules` extraneous entry; `npm ci` in mobile-ci likely failing.
  10. Any push of `packages/**` to development_master triggers web production deploy.
