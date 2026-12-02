# ADR-0002: Config code lives in the HLD packages `@ezazi/schemas` and `@ezazi/services`; `@ezazi/types` waits for OpenAPI

- **Status:** Accepted
- **Date:** 2026-12-01
- **Decided by:** Mobile module owner
- **Supersedes:** the 2026-11-26 choice of a separate `@ezazi/published-config` package (IMPLEMENTATION_PLAN decision 6, never committed)

## Context
- HLD (v3 §9.II, v3.3 package table): `@ezazi/schemas` = "Zod schemas shared with backend"; `@ezazi/services` = business
  logic and domain services; `@ezazi/types` = "auto-generated from OpenAPI"; `@ezazi/config` = ESLint/Prettier/TS/Tailwind
  presets; `@ezazi/clinical-rules` = clinical rules.
- The first build put the contract, the resolver and the fallback document into a new package, `@ezazi/published-config`,
  which the HLD does not list.
- `@ezazi/types` today holds one hand-written `AppConfig` that web compiles against. There is no backend OpenAPI yet.
- EZ-1205 (paused): adopting `@ezazi/types` / `@ezazi/config` should wait until the admin contract is defined, ideally
  generated from the API spec, and needs the web side's agreement.
- No new HLD departure: hooks and state stay in the app because the team already uses zustand instead of the HLD's
  `@ezazi/store` / `@ezazi/hooks` (lint-enforced app-wide), and file names follow the repo's camelCase while the HLD's
  kebab-case is an open team decision. This ADR follows both existing choices; it adds none.

## Options considered
- **Keep `@ezazi/published-config`.** Works; a package the HLD does not have.
- **Only `@ezazi/schemas`; resolver in the app.** One new HLD package; business logic web or an admin preview could reuse
  stays in the app.
- **`@ezazi/schemas` + `@ezazi/services`.** Both HLD packages; two new packages for the web Docker build to list.
- **Also export the type from `@ezazi/types` now.** Puts a derived type where the HLD wants a generated one, and couples
  web's build to `@ezazi/schemas`.

## Decision
- `@ezazi/schemas` (zod only, nothing clinical): the schema, structural rules (`checkDocumentRules`), field paths,
  text-field rules (`textRule`), issue kinds, the example and the JSON Schema export.
- `@ezazi/services` (schemas + clinical-rules): `resolveConfig` (merge onto the app's fallback, validate, normalise, rules,
  clinical locks, the three layers of ADR-0004).
- `@ezazi/clinical-rules`: ranges, alert thresholds, risk score, their profiles, resolvers and guardrails (additive).
- The mobile app: the fallback `default.json`, fetch, `config.db`, the store and the hooks. Hooks and state stay in the
  app because the team uses zustand, not the HLD's `@ezazi/store` / `@ezazi/hooks`.
- `@ezazi/types` is **not changed**. When the backend publishes OpenAPI, `PublishedConfig` is generated into it with
  `openapi-typescript`, a contract test checks it against the Zod schema, and `AppConfig` is retired with the web
  lead's agreement.
- `@ezazi/config` is not used for config (EZ-1205 stays paused).
- New package file names follow the repo's camelCase; the HLD's kebab-case is a team-wide decision still open.

## Consequences
- Every config piece is in the package the HLD names for its job; eslint keeps `@ezazi/schemas` free of clinical,
  UI, network and Node code, and both packages free of `@ezazi/types` (no cycle).
- **`apps/web/Dockerfile` must copy `packages/schemas/package.json` and `packages/services/package.json`** before or with
  the first merge that makes mobile depend on them, or the web image's `npm install` fails (web team).
- Mobile CI now runs both packages' tests (`turbo --filter=./apps/mobile...`).

## Evidence
`packages/schemas/README.md` · `packages/services/README.md` · root `.eslintrc.cjs` (SCHEMAS_IMPORTS, PURE_SHARED_IMPORTS) ·
HLD v3 §6.1, §9.I–§9.III; HLD v3.3 package table · Jira EZ-1205.
