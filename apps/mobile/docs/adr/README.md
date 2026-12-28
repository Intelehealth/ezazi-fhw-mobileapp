# App-wide decision records (ADRs)

An ADR records one decision that shapes more than one module of the mobile app: its context, the options weighed, what
was decided and what it costs. ADRs are never edited to change their meaning. A new decision that replaces an old one is
a new ADR marked **Supersedes**, and the old one is marked **Superseded by**.

Decisions that only shape the labour module are in `src/features/labour-care-guide/docs/adr/`. The HLD (v3.3, §9.V) asks
for ADRs in a root `docs/adrs` folder; mobile work stays inside `apps/mobile` (ARCHITECTURE_RULES §1), so mobile ADRs live
here and can be moved when the team sets up the root folder.

A decision that departs from the HLD says so in its Context, names the HLD line, and is **Proposed** until the sign-off the
HLD asks for is recorded (v3.3: Eng Lead + Clinical Lead + Product for any departure from lift-and-shift).

## Index

| # | Decision | Date | Status |
|---|---|---|---|
| [0001](0001-app-defines-the-published-config-contract.md) | The app defines the `getPublishedConfig` response format; web implements the API | 2026-12-01 | Proposed (sign-off pending) |
| [0002](0002-config-code-in-hld-packages.md) | Config code lives in the HLD packages `@ezazi/schemas` and `@ezazi/services`; `@ezazi/types` waits for OpenAPI | 2026-12-01 | Accepted |
| [0003](0003-config-cache-in-config-db.md) | The published config is cached in its own SQLite file, `config.db`, as one raw document | 2026-12-01 | Accepted |
| [0004](0004-clinical-numbers-in-three-layers.md) | Clinical numbers resolve in three layers; server values wait for clinical sign-off | 2026-12-01 | Accepted |
| [0005](0005-config-start-up-budget.md) | Start-up budget for config: fallback trusted, cached document checked once per start | 2026-12-01 | Accepted |
| [0006](0006-shared-client-profiles-in-ezazi-config.md) | Each client's shared facts live once in `@ezazi/config`; each app adds only its images, display name and servers | 2026-12-03 | Proposed (sign-off pending) |
| [0007](0007-phase1-response-shape.md) | The published config's shape follows the Phase 1 sheet: input type, date limits, care team, parity rule | 2026-12-08 | Proposed (sign-off pending) |
| [0008](0008-merging-development-master.md) | Merging `development_master` into the sync branch — what changed on each side, and why | 2026-12-18 | Accepted |
| [0009](0009-stage3-delivery-form-config.md) | The Stage 3 delivery form reads its config through one small hook; Android's required inputs are locked mandatory | 2026-12-09 | Proposed (clinical sign-off pending) |
| [0010](0010-field-level-tolerance.md) | A bad field in a server config is skipped on its own; only a document-level fault rejects the document | 2026-12-09 | Proposed (sign-off pending) |
| [0011](0011-stage3-delivery-save.md) | The Stage 3 delivery form saves in one transaction, starts only the first postpartum card, and pauses Stage 1/2 cards while it is open | 2026-12-09 | Proposed (sign-off pending) |
| [0012](0012-contract-follows-the-deployed-response.md) | The contract follows the deployed Phase 1 response: Visit Details sections, data types, nested children, the alert range, `version` | 2026-12-28 | Proposed (web lead sign-off pending) |

## Template

```markdown
# ADR-NNNN: <the decision, as a sentence>

- **Status:** Proposed | Accepted | Superseded by ADR-XXXX
- **Date:** YYYY-MM-DD
- **Decided by:** <role>
- **Supersedes:** ADR-XXXX (if any)

## Context
What forced a decision: the problem, the HLD line, the constraint. Facts, with sources.

## Options considered
Each option in a line or two, with what it would cost.

## Decision
What was decided, precisely enough to test.

## Consequences
What gets better, what gets worse, what is now harder to change, what must be watched.

## Evidence
Commits, plan docs, device results, tests that pin it.
```
