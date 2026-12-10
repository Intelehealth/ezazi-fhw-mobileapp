# ADR-0006: Each client's shared facts live once in `@ezazi/config`; each app adds only its images, display name and servers

- **Status:** Proposed (sign-off pending: Eng Lead, web lead)
- **Date:** 2026-12-03
- **Decided by:** Mobile module owner
- **Supersedes:** the 2026-12-01 direction "repurpose `packages/config` to tooling presets only; mobile unchanged" (never recorded as an ADR)

## Context
- HLD (v3 §9.II, v3.3 package table): `@ezazi/config` = ESLint/Prettier/TS/Tailwind presets; per-deployment values = each
  app's build/env config. This ADR departs from that line: the package also holds the client profiles.
- The repo's own docs already describe `@ezazi/config` as the "multi-tenant client registry" shared by both apps
  (`ARCHITECTURE.md`, `ARCHITECTURE_RULES.md` §7 and §10), but no ADR recorded it.
- Before this change the same facts were typed three times: `ClientBrandConfig` in `packages/config` (used by web), a
  mobile copy of that type (`apps/mobile/src/core/config/clients/types.ts`), and the values (colours, phone, calendar,
  country) in both apps' `clients/default.ts` and `clients/nepal.ts`. The copies had started to drift (`ctaGradient`
  copied by hand; `postalCodeLength` only in mobile).
- Server URLs and images differ by app on purpose: web reads URLs from `VITE_*` env and loads images by URL; mobile keeps
  URLs in its build profile and loads images with `require()`.

## Options considered
- **A. Follow the HLD strictly.** `@ezazi/config` becomes tooling presets; web moves its imports to a local type; mobile
  keeps its own copy. Duplication stays.
- **B. Mobile imports the existing type only.** Removes the type copy; the values are still typed in both apps.
- **C. Shared profiles in `@ezazi/config` (chosen).** One `ClientProfile` per client in `packages/config/src/clients/`;
  each app spreads it and adds its own parts. Tooling presets can still be added to the same package later.

## Decision
- `packages/config` exports `ClientProfile` (id, countryCode, countryName, calendar, locale, postalCodeLength, phone,
  theme, branding) and one profile per client: `DEFAULT_CLIENT` (India / eZAZI) and `NEPAL_CLIENT` (Nepal / eLCG).
- `ClientBrandConfig` gains `countryName` and `postalCodeLength` as **optional** fields, so web compiles unchanged.
- An app's client file is `{ ...NEPAL_CLIENT, displayName, assets, servers }`. Display name, images and server URLs never
  go into the package; mobile-only server URLs are added to mobile's own `ServerUrls`.
- Mobile adopts it now. Web adopts it when the web team chooses (2 files); until then web keeps working as it is.

## Consequences
- A client's colour, phone code, calendar or postal length is changed in one file, for both apps.
- Mobile behaviour is unchanged: `apps/mobile/src/core/config/clients/__tests__/profiles.test.ts` pins every field of both
  profiles (written before the change) and checks every shared field is the package's own value.
- `packages/config` now has unit tests (`src/clients/__tests__/clients.test.ts`) for the profiles' shape and values.
- `DEFAULT_SERVERS` / `NEPAL_SERVERS` (placeholders) stay for web; nothing in mobile reads them. Removing them is the web
  team's call.
- Moving brand colours to an HLD `@ezazi/tokens` package later stays possible: only `theme` would move.
- Watch: `@ezazi/clinical-rules`, `@ezazi/schemas` and `@ezazi/services` must never import `@ezazi/config` (eslint enforces).

## Evidence
- Checks run on the change (2026-12-03): mobile `tsc`, eslint, eslint-rule tests (11) and jest (1208); `packages/config`
  `tsc`, eslint and vitest (10); web `tsc`, eslint, `vite build` and vitest (706/708). The 2 web failures (`app.routes`,
  `profile.component`) are timing failures that fail without the change too and pass alone with it.
- An independent prototype in a separate worktree reached the same result; its only diff was the planned `countryName`.
