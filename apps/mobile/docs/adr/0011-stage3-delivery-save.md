# ADR-0011: The Stage 3 delivery form saves in one transaction, starts only the first postpartum card, and pauses Stage 1/2 cards while it is open

- **Status:** Proposed (Eng Lead + Clinical Lead + Product sign-off pending: three deviations from Android, HLD v3.3 §9.V)
- **Date:** 2026-12-09
- **Decided by:** Mobile module owner
- **Supersedes:** nothing

## Context
- Android's delivery save (`DeliveryDetailsRepository.saveDeliveryDetails`) runs its steps one by one without a transaction:
  the encounter, the obs, the first Stage 3 card, then Decision Pending and `VISIT_RISK`. A failure in the middle leaves a
  half-saved visit (Decision Pending already `'false'`), a retry writes the obs again under new uuids, and a double tap
  saves twice.
- Android keeps creating Stage 2 cards while the form is open, so a nurse can be handed a Stage 2 card after she has ended Stage 2.
- Stage 4 (the postpartum monitoring after the first card) is not built; the card engine knows only Stage 1 and 2 schedules.
- HLD v3.3 §9.V requires a ticket for every behaviour change from the legacy app. The HLD's structure rules apply (shared
  rules in a package; features isolated). Where the HLD and Android differ on behaviour, Android wins (decided 2026-12-09).

## Decision
1. **One atomic save** (`features/delivery-details/data/deliveryRepository.ts`): encounter, obs, the first card, Decision
   Pending, the visit's sync mark and `VISIT_RISK` in one `transact`; any failure rolls all back. A visit that already has a
   delivery encounter with obs, or its first postpartum card, answers `alreadySaved` and writes nothing. Validation is re-run
   inside (`validateDelivery`). The delivery encounter is inserted by its own uuid and never deduped by (visit, type)
   (Android's CONFLICT_REPLACE), so an older voided or empty delivery row cannot leave the new obs without an encounter.
2. **Everything Android writes is written the same way**: the delivery encounter is timed when the form was opened; the first
   card `Stage3_Hour1_1` (`NORMAL` marker, `privacynotice_value` `'true'`) is timed at the save and written through
   `writeCard`; Decision Pending `'false'`; the visit marked for sync; `VISIT_RISK` `'0'` (only reached when the card was written).
   `refreshVisitRisk` is not used: Android sets the literal `'0'`.
3. **First card only.** Saving creates `Stage3_Hour1_1` and nothing else. The card engine returns `notMonitored` for it,
   so no card, Decision Pending or alarm follows until Stage 4 is plugged in. Mother deceased with "Labour completed" is as
   Android (postpartum cards still start); parked until Stage 4.
4. **Stage 1/2 cards pause while the form is open.** An in-memory gate
   (`core/services/cardGeneration/deliveryFormGate.ts`) makes the scan write nothing for that visit (no card, Decision
   Pending or Missed marker) and report no due time, so no alarm is armed for it. `openDeliveryFormSession().close()` releases it and rescans: a
   cancelled form returns to the Timeline with the running stage carrying on, and a late card is written at the scan
   moment as Android does for any late card. After a save the Stage 3 card exists, so Stage 1/2 never write again.
   In memory on purpose: an app kill clears it, which behaves like a cancel. Holds are counted per visit, so a second form
   (remount, double navigation) is not released by the first one closing; a session that never closes keeps its visit
   paused until the app restarts (no timeout; logout does not reset the gate, a form that unmounts releases its own hold).
   <!-- 2026-12-23: said "or the gate is reset at logout", but nothing calls the reset at logout. -->
5. **The delivery encounter is not a timeline card** (as Android): `findTimelineByVisit` leaves out `DELIVERY_OUTCOME_STAGE3`.
   Latest-card reads are unchanged.
6. **The HLD §10 analytics columns** (`captured_at_stage`, `deployment_variant`) are **not added**: Android and the repo have
   neither, adding them needs a migration and a backend change. Skipped until the backend confirms; the HLD item stays open.
7. **The Timeline opens the form by route name** (Phase 6): End Second Stage → "Stage-3 & Early Postpartum" → Yes calls
   `endStage2`, which re-reads the visit (Stage 2, visit holder, not completed, no delivery saved) and writes nothing, then
   navigates to `DeliveryDetails` with `{ visitUuid }`. As Android, there is no second confirmation and nothing is written until
   Save. After a save the highest card is `Stage3_Hour1_1`: the strip shows Very Early PP, the card is pending but opens nothing
   (`access: 'none'`) until Stage 4, and the minute scan leaves the visit alone (no card, no Decision Pending, no alarm).
8. **Structure follows the HLD:** the rules are in `@ezazi/clinical-rules`; the feature is isolated
   (`features/delivery-details`, no import from `labour-care-guide`, lint probes in `eslint-rules.test.cjs`); the clock is read only through `nowMs()` (the
   labour override covers the new folder).

## Consequences
- Three deviations from Android need the sign-off ticket: atomic save with a double-save guard, the card pause, and no
  half-saved state. None changes what is stored.
- If the app dies while the form is open, nothing was written and the visit resumes by itself.
- A card that fell due during the form is written late, at the scan time, on close; the next card counts from it
  (Android's own "no backfill" rule).
- The save needs `now` and `openedAtMs` from its caller: the form (Phase 5) records the open time when it appears.
- The UI must join multi-select values in the order the nurse picked them and add the `delivery.*` i18n keys (en, ne, hi)
  with a coverage test.
- Admin birth weight bounds apply to a Live Birth only (decided 2026-12-09, like Android's "weight required" rule); a Stillbirth is never blocked by them.
- Package validation adds, over Android: AMTSL "None" exclusivity (Android's picker enforces it at click time) and whitespace-only
  "specify" texts count as empty. Congenital "Other" text is required only for a lone "Other", as Android.
- `useBirthWeightBounds()` supplies the admin's birth weight limits; the form passes them in.

## Open
- Stage 4's schedule after the first card, End Third Stage, and SOS on postpartum cards (disabled after a delivery today).
- The "View LCG" / "Postpartum Report" screens: neither exists.
- The analytics columns, once the backend decides.
- Whether the patient-attribute path for the active-labour time (Nepal) is needed.
