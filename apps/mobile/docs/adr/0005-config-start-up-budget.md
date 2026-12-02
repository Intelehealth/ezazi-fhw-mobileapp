# ADR-0005: Start-up budget for config: fallback trusted, cached document checked once per start

- **Status:** Accepted
- **Date:** 2026-12-01
- **Decided by:** Mobile module owner

## Context
Measured on the 8.7" tablet, release build, 2026-12-01:
- Resolving the built-in fallback ran zod over the whole 74 KB document at every start: 111–116 ms, before the first
  screen rendered (plan budget: 15 ms).
- After that, the first zod check of a cached document costs 138–182 ms; a later check of the same size costs ~25 ms.
  The difference is zod's one-time warm-up of the large schema. `z.config({ jitless: true })` did not change it.
- The splash lasts at least 3 s and waits at most 1 s for the cached config (`waitForConfigHydration`).

## Options considered
- **Leave as is.** First render ~110 ms late at every start.
- **Trust the fallback.** It is ours and bundled; tests can prove it is already in validated form.
- **Also skip checking a cached document already checked by this app build.** Removes zod from offline starts; needs a
  stored build id and a trust rule that is easy to get subtly wrong (stale trust during development).

## Decision
- `default.json` is stored in validated form, and a test proves `publishedConfigSchema.parse(default)` changes nothing; the
  app passes `fallbackIsParsed: true`, so the fallback is never validated on the device. Server and cached documents are
  always validated.
- No cache-skip for now.
- Budgets: fallback resolve ≤ 15 ms (measured 5.1–5.5 ms); cached config applied ≤ 300 ms after start, inside the splash
  (measured ~185 ms: read 31–41 ms + check 138–182 ms). Debug-level timing lines stay in `configStore.ts` to re-measure.

## Consequences
- The first screen no longer waits for config.
- The zod warm-up still happens once per start, after the first render, during the splash.
- Re-decide (cache-skip) if a slower tablet shows a visible delay or the cached path exceeds 300 ms.

## Evidence
Device check 2026-12-01 logs (`[PublishedConfig] … in N ms`) · `apps/mobile/src/core/config/published/__tests__/fallback.test.ts`
("is stored in validated form") · `packages/services/src/config/__tests__/resolve.test.ts` ("fallbackIsParsed").
