# ADR-0008: Merging `development_master` into the sync branch — what changed on each side, and why

- **Status:** Accepted
- **Date:** 2026-12-18
- **Decided by:** Mobile module owner (Arpan), decision by decision, over the 30 conflicted files
- **Supersedes:** nothing. It records decisions taken where two branches disagreed.

## Context

Two mobile branches grew apart for six weeks: `revamp-sync-module-arpan` (sync engine, patient
registration, search, pregnancy details) and `development_master` (labour card engine, published
config, the UI theme sweep). The merge base is `59eba1f`; 235 commits on one side, 100 on the other.

**Thirty files conflicted. Every one of them was the same two authors.** The web developers also
landed on `development_master` in that window, but only in web files, so none of their work collided.

Most conflicts were two feature sets meeting in one file and both sides were kept. This ADR records
only the cases where **one side's code had to change**, so that anyone reading the other branch's
history can see why their line is gone.

A read-only audit of the merge plan ran before any file was written; it found 40 problems in the plan
itself, 17 of which would have stopped the build. Several decisions below exist because of it.

## Decisions

### 1. The published-config fetcher moved to `core/api/config.api.ts`

`config/published/runtime/configApi.ts` is now `core/api/config.api.ts`, and it builds its client with
`createAppApiClient('config', …, { showProgress: false })` instead of `createApiClient`.

*Why:* every axios instance in this app comes from one factory, which attaches the debug traffic log
and the progress-overlay interceptor; a client made any other way is invisible to both and nothing
fails. The rule is enforced by eslint and exempts only the factory itself. The same question was
settled the same way for sync: the module orchestrates, and its endpoints live in `core/api`.
`showProgress: false` is what the fetcher's own comment already asked for — the Splash fetch must
never raise the blocking overlay.

The endpoint rule and `eslint-rules.test.cjs` now pin the new path. Eleven references across seven
files moved with it, including a `jest.requireActual` that named the path twice.

### 2. `core/ui/icons.tsx` is deleted; `core/ui/icons/` is the one registry

Five registry entries moved into `iconPaths.ts` (`search`, `calendar`, `camera`, `image`, `warning`).
`chatBubble`, `videoCamera`, `RxIcon` and `SosAlertIcon` were **not** carried across: nothing in the
merged tree imports them, because the Timeline restyle replaced the components that did.

*Why the deletion is not optional:* with both `icons.tsx` and `icons/index.ts` present, TypeScript and
Metro resolve `./icons` to the **file** before the folder, so the barrel is shadowed and several icon
components become unreachable.

### 3. Logout keeps the database and the setup keys

Logout clears the session keys only and does not call `teardownDb()`.

*Why:* the offline store is location-scoped, not user-scoped — the first sync pulls the whole
facility's archive, so those rows belong to the facility and any nurse there is meant to see them.
The legacy agrees (`HomeActivity.java:1635-1646` clears nothing; only Reset app destroys the store).
Deleting also takes the pull cursor, so every logout would cost a full re-import.

The setup keys matter separately: "has this device been set up" is answered by `locationUuid` and
`basicCredential`, which logout leaves alone. Asking the session keys instead made an in-session
logout go to Login while a cold start after it went to Setup.

The config-at-Splash behaviour is kept whole: a device that is **not** set up still waits for the
server's config before Setup, and Splash holds with Retry.

### 4. `phase: 'ready'` means the first download landed, not the schema is applied

The bootstrap applies the schema, writes the credentials row, runs the first download, and only then
sets `ready`.

*Consequence, accepted:* the labour view models that gate on `phase === 'ready'` stay inert until that
download succeeds. On a device in that state there is no clinical data at all, so there is nothing for
those screens to show, and Refresh retries the download.

### 5. The nurse's user uuid comes from the keystore

`readWriterIdentity()` is the one accessor. `loggedInUser.ts` no longer reads
`tbl_user_credentials.creator_uuid_cred`, and eslint refuses that column anywhere but the three files
that declare or write it.

*Why:* the database row can hold the **previous** nurse until Home moves the new one in, which is why
the old reader had to compare provider uuids to be safe. The keystore cannot go stale — written at
login, cleared at logout. It is also readable from a headless alarm tick without opening the database,
which is what the card scan already relies on.

The table is still written at login. Emptying it is deferred, not done.

### 6. `obs.markVoided` is restored; the labour module's voiding is unchanged

A refactor on the sync branch had removed `markVoided` as dead code — that branch had no labour module.
It is back, with a comment naming its one caller.

*Why:* the capture save is the only local void in the app, and it is load-bearing. It is how a removed
medicine actually goes, how a stale "No" row is cleared when an infusion changes, and how a missed
marker is overridden when the saved data wins. **No labour code changed for this.**

The rule it appears to break is narrower than it looks: a row is never *created* voided (`ObsInput`
omits the column), and that still holds. The sync path was already built for a locally-voided row —
the push carries it, and a push reply may not un-void it. The server accepts `voided: 1`.

### 7. The bulk encounter writer is gone; `upsert` does its job

`insertManyReplacing` is removed. It existed because the other branch's writer deduped by
(visit, type) and cards must not be deduped — but a 2026-12-02 refactor moved that dedupe out of the
writer and onto the caller, so `upsert` already writes exactly the uuid it is given, dirty, without
looking for another row. Its four test call sites now use `upsert`; `insertCard` writes through the
shared local writer.

`DB_CONVENTIONS.md` now states which encounter writer dedupes and which does not.

### 8. Reset app stops the card engine and deletes `config.db`

The two functions Reset app used to call were replaced by the card-alarm rewrite; `stopMonitor()` is
now exported and Reset app calls it. Reset app also calls `deleteConfigDb()`, which three records
already required of this branch.

### 9. The Timeline route takes a visit uuid

`Timeline: VisitRouteParams` replaces the all-optional placeholder that existed only while no
repository could supply a visit. Three screens that navigated with no params already had the uuid in
hand and were discarding it.

## Consequences

- One axios factory again, so every network call including config is logged and the config call is the
  second one deliberately kept off the progress overlay.
- One icon registry. A name used by either feature set resolves; two unused components were dropped.
- Logout is cheap and the first sync is not repeated. A shared device shows facility data to any nurse
  at that facility, which is the model the offline store was built on.
- The labour screens depend on the first download having landed. That is a real coupling and it is new.
- The nurse's uuid has one source and a lint rule holding it there.
- Local voiding exists in exactly one place and is documented as such in `ARCHITECTURE_RULES.md` §6.

## Evidence

- `tsc`, `eslint`, the eslint rule-regression suite and `jest` all pass: 251 suites, 2,637 tests.
- Two faults were caught by those tests rather than by review: a timezone shift introduced into the
  app bar's "Last Refreshed" (the stored cursor is shown as written, matching the legacy per column),
  and a test asserting a two-argument `login` that now takes three.
- `ARCHITECTURE_RULES.md` §6 and §9, `DB_CONVENTIONS.md` §3 and §10, `MOBILE_STACK.md` §3 and §6, and
  `CONFIG_CONVENTIONS.md` carry the rules this ADR summarises.
