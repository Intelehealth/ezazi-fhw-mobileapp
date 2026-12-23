# delivery-details

Stage 3 of the labour flow: the delivery form (UI "Delivery Outcome"). The nurse records the delivery, the placenta and the
newborn; saving it starts the first postpartum card. Android: `stage3/` (`WomenDeliveryDetailsActivity`,
`DeliveryDetailsRepository`). Stage 4 (the postpartum monitoring that follows) will be a feature of its own,
`features/postpartum`, plugged in later.

This README describes what is here and why; it holds **no status** (status lives in git and in
`apps/mobile/LABOUR_OPEN_POINTS.md`). Decisions: `docs/adr/0011-stage3-delivery-save.md` (save, pause, first card only) and
`docs/adr/0009-stage3-delivery-form-config.md` (config).

## Layers (MVVM, labour ADR-0002)

| Layer | Where | Holds | Built |
|---|---|---|---|
| Model | `data/deliveryRepository.ts` | `saveDelivery`: the one atomic save (the only code here that writes) | Phase 3 |
| Model | `data/deliveryReader.ts` | `readDeliveryContext`: active-labour time, delivery saved?, first postpartum card there? | Phase 3 |
| Model | `data/deliveryFormSession.ts` | `openDeliveryFormSession`: holds the visit's Stage 1/2 cards while the form is open, releases them on close | Phase 3 |
| Model | `domain/deliverySave.types.ts` | Input and result types of the save | Phase 3 |
| Domain | `domain/deliveryForm.ts`, `deliveryForm.schema.ts`, `deliveryControls.ts`, `deliveryOptions.ts`, `dateLimits.ts` | Form values and their stored form, the package's Save rules + the admin's mandatory flag as a zod schema, which control draws which input, the options that are on, the date limits from config | Phase 5 |
| Model | `data/deliveryHeaderReader.ts` | The patient the header shows (name, EZ id, age, gravida) | Phase 5 |
| ViewModel | `stores/useDeliveryFormViewModel.ts`, `useDeliveryHeaderViewModel.ts` | Three tabs over one react-hook-form, Next checks its own tab, one Save, the card pause, `alreadyRecorded`, the header patient | Phase 5 |
| View | `screens/DeliveryDetailsScreen.tsx`, `components/` | Title, tabs, action bar, the leave / save-failed / already-recorded dialogs; the app bar (`components/DeliveryAppBar.tsx`: header + 4-step strip) is mounted by the navigator | Phase 5 |

All clinical content (fields, options, conditions, limits, validation, stored values, the first card's content) is in
`@ezazi/clinical-rules` (`delivery/`, ported from Android with source lines); concept uuids are in
`core/db/constants/obs.ts`; per-field config is read with `useDeliveryField` (`core/config/published/stage3.ts`).
This feature imports nothing from `labour-care-guide` (lint-enforced); what both need lives in `core/`.

## The screen (Phase 5)

<!-- 2026-12-15: the app bar moved from the screen into the navigator (MOBILE_STACK §3.1). Original line kept for reference:
Route `DeliveryDetails` (`{ visitUuid }`, registered in `RootNavigator`, no navigator app bar: the screen draws its own header).
-->
Route `DeliveryDetails` (`{ visitUuid }`, registered in `RootNavigator` with the header preset `deliveryAppBar`). The navigator
mounts `components/DeliveryAppBar` (patient, shortcuts, ✕, the four-step strip; dark status-bar icons); the screen never draws
it. Sideways with the keyboard up the screen hides it with `navigation.setOptions({ headerShown: false })`; the strip and the
title give way with the keyboard up or sideways (`components/useDeliveryChrome`, read by both).
**Opened from the Timeline (Phase 6):** End Second Stage → "Stage-3 & Early Postpartum" → Yes navigates here by route name with
`{ visitUuid }`, after the view model re-read the visit (Stage 2, visit holder, not completed, nothing saved yet). Nothing is written
until Save. After a save the Timeline shows "Very Early PP" in the strip and the first postpartum card, which opens nothing until
Stage 4.

- **Figma "Delivery Details":** header (name, "EZ-10517 · 28 years · G1", ✕), the four-step strip (`core/ui/StageStepper`:
  Stage 1 and 2 done, Delivery Outcome active, Very Early PP pending), the title, three underlined tabs (`TabPager`), the
  fields in a card, and the bottom bar: Next alone on the first tab, Back + Continue on the second, Back + Save on the third.
- **One form, one save.** Next / Continue check only that tab (`form.trigger` on its inputs, a failed try shows the tab's
  errors as "Women Delivery Details (4)" and scrolls to the first); the last tab runs every rule and saves, or opens the
  first tab in error. Nothing is saved per tab and there is no draft (labour ADR-0007).
- **Android's rules, from the package.** What an input is, its options, when it shows (`isDeliveryFieldVisible`) and
  `validateDelivery` are `@ezazi/clinical-rules`; the screen holds none of it. An answer whose input stops showing is cleared
  (`withoutHiddenAnswers`), as Android hides and clears them, so a stale tear degree is never saved.
- **Config (admin):** every input is read through `useDeliveryFields` inside `<PinnedConfig>` (the config as the form opened).
  The admin changes the label, which options are on (label only, never a value), the text length of a "Please specify" box,
  optional date limits of the two date pickers (the default has none below today, as in Android; the active-labour and
  delivery-date rules are checked on Save) and the birth weight limits (Live Birth only). An optional input (abnormality, stillbirth type) an admin makes
  mandatory is asked for; for every other input the package's rule is the rule.
- **Stored values:** dates are picked as `YYYY-MM-DD` and stored `dd/MM/yyyy` (Gregorian, even in Nepal), times `HH:mm`.
  The AMTSL and anomaly lists keep click order.
- **Leaving:** the system Back and the app bar's ✕ (the navigator's back, stopped by the screen's `beforeRemove` guard) ask "Are you sure you want to go back?"; Yes discards and
  returns to the Timeline (Android). A saved form leaves without asking. A visit that already has a delivery shows
  "Delivery already recorded" and leaves.
- **The visit's cards:** `openDeliveryFormSession` when the form appears, `close()` when it goes away (mount / unmount).
- **Texts:** `delivery.*` in `en.json` only (`hi` and `ne` are empty files today). A coverage test
  (`domain/__tests__/deliveryLabels.test.ts`) fails when the package gains a key with no English text.

### Figma and Android differences in the screen

| | Android | Figma | Here |
|---|---|---|---|
| Tabs, Next / Back / Continue | one scrolling form, one Save | three tabs | Figma's tabs; Android's single save at the end |
| Last tab's button | Save | Save (frame 1:11198) | **Save**; the first tab's Next and the second's Continue as drawn |
| Placenta date | a date and a time | time only | **both** (Android; decided 2026-12-09), side by side |
| "Placenta & membrane status" | Complete / Retained | Yes / Retained | label "Yes", stored value stays "Complete" |
| Type of birth | Live Birth / Stillbirth | Live Birth / Still Birth | Android's "Stillbirth" (2026-12-15), stored "Stillbirth" |
| Captions | "Type of Stillbirth", "Sex", "Degree of Perineal Tear", "Skin-to-skin contact" | "Type of still birth", "Select sex", "Select degree", "Skin to skin contact" | Android's wording (2026-12-15); the form shows captions in capitals |
| Gestation | Full-term, Pre-term, IUGR, Post-term; label "(weeks)" | Full - Term, Pre term, IUGR, Post Term | Figma's labels, Android's values and "(weeks)" |
| "Delayed cord clamping done" | **not in Android** | a Yes / No input on the Newborn tab | **not built**: it has no Android concept; needs a decision (new field, clinical sign-off, concept id, backend) |
| Breastfeeding label | "Breastfed within 1 hour of delivery" | "Early initiation of breastfeeding (withing 1 hour)" | Android's wording (2026-12-15) |
| Mode "Ventouse" | Ventouse | "Venduse" (typo in the frame) | Ventouse |
| Header shortcuts | none | "View LCG", "Postpartum Report" | **shown** (2026-12-10) with the Timeline's shared chips (`core/ui/HeaderShortcutChips`); like the Timeline's they only log until those screens exist |
| Success | toast, back to the Timeline | not drawn | toast "Delivery outcome details saved successfully" (Android text), back to the Timeline |
| Phone layout | phone UI | tablet only (800 wide) | phone derived from the same tokens; tablet from Figma units |

<!-- 2026-12-15: Stage 3 captions and the Stillbirth chip follow Android (UI_CONVENTIONS §12). Original rows kept for reference:
| Type of birth | Live Birth / Stillbirth | Live Birth / Still Birth | label "Still Birth", stored "Stillbirth" |
| Breastfeeding label | "Breastfed within 1 hour of delivery" | "Early initiation of breastfeeding (withing 1 hour)" | Figma's wording, typo corrected ("within") |
-->

### Figma check (live Figma reads, 2026-12-11)

**Matched** (asserted at 800 dp and 600 dp in `screens/__tests__/DeliveryDetailsScreen.figma.test.tsx`; frames 1:10963,
1:11080, 1:11198, 1:14749, 1:15016, 1:15032):
- Header block, patient name and identity line, the two header chips, the ✕ box, the four-step strip (bars, labels, gaps).
- Title, tab labels and colours, tab width (label + 32 each side), label to underline 12, underline 5 high in the client
  primary colour (`colors.deliveryTabIndicator`), the label 16 under the title with no extra padding, the strip on the 40 margin.
- Captions (Bold 18, tracking 0.84, #4A4665, 8 to the control, scaled), the 80-high field boxes (date, time, dropdown,
  multi dropdown, text), field and date | time gaps, the card (radius 24, shadow, no padding).
- Chips (unselected, selected, degree row, APGAR 105 wide, 6 + 5 per row), Next / Back / Continue / Save.
- The open lists: card radius 16, 1.333 border, 18 padding on every side, rows Regular 18 #17133B, rows 54 apart (Mode) and
  55 apart (AMTSL, with the 23 #323B47 check square 12 from the label), all floored at the 48 dp touch target.
- The AMTSL pills: 16 under the field, 52 high, full radius, 1.6 border, #F0EDFF, padding 18, gap 9, check 18, Bold 16 #615D75.

**Still open:**
- White-label: Figma binds the tab underline, the strip's done bars and the header chip labels to `--primary-color`;
  all three read `colors.primary` from the client profile (teal on Nepal), checked by `core/ui/__tests__/clientColourChrome.test.tsx` (2026-12-14).
- Chip side padding (16 at every width; 12 would be exact at 600 dp) and chip border (1 at 600 dp; 0.75 exact).
- The tab strip's bottom line colour (not readable from the export; #DED9F0 used).
- Not in Figma, so device-checked only: the error look under an input, the calendar and time sheets, the leave / save-failed /
  already-recorded dialogs, the notch and inset heights, and the phone layout.

## What the save does (`saveDelivery`, ONE transaction)

1. Re-reads the visit: a delivery (or the first postpartum card) already there returns `alreadySaved`, nothing written.
2. Re-runs `validateDelivery` (the form validates too): `invalid` writes nothing. The package checks what Android checks (mandatory,
   conditional, date, placenta interval, APGAR range, AMTSL "None" exclusivity, admin birth weight bounds); it does NOT
   check that a select value is one of its options or that a number is well-formed: the controls do that, as in Android.
3. Writes, parent before child: the `DELIVERY_OUTCOME_STAGE3` encounter (timed when the form was opened; inserted by its own uuid,
   never deduped by (visit, type), so obs never hang off a different row; an older voided or empty delivery row stays), one obs per
   non-empty answer, the first postpartum card `Stage3_Hour1_1` with its `NORMAL` marker (through `writeCard`, timed at the
   save), Decision Pending `'false'`, the visit marked for sync, `VISIT_RISK` `'0'`.
4. Any throw rolls everything back and returns `failed`; the form keeps its input and can save again.

## Cards while the form is open

`openDeliveryFormSession(visitUuid)` marks the visit in `core/services/cardGeneration/deliveryFormGate.ts` (in memory). The
card scan then writes nothing for that visit and arms no alarm for it. `close()` releases it and rescans, so a cancelled
form returns to the Timeline with the running stage carrying on. After a save the Stage 3 card exists and the engine leaves
Stage 3 cards alone (Stage 4 is not built), so Stage 1/2 never write another card.

## Deviations from Android (also app ADR-0011)

| Android | Here | Why |
|---|---|---|
| Not atomic: a retry duplicates obs, Decision Pending is set even when the first card fails | One transaction, rollback on any failure | Data integrity (decided 2026-12-09) |
| No double-tap guard | `alreadySaved` | Same |
| Stage 2 cards keep running while the form is open | Paused while it is open; resume on cancel | Decided 2026-12-09 |
| A hidden input's text is still saved | Never saved (package) | Phase 1 |
| Active-labour time: patient attribute in Nepal, Admission obs elsewhere | Admission obs only (the patient attribute is not modelled) | Open point below |

## Open items

- **The screen (Phase 5) did:** add the `delivery.*` keys (English; `hi` and `ne` are empty files) with their coverage test, keep
  multi-select values in click order, and open / close the card session on mount / unmount. **Phase 6 did:** hook the
  Timeline to the route and the strip state after the save. **Still open:** the "View LCG" / "Postpartum Report" header shortcuts
  (no such screens exist).
- **Admin birth weight bounds apply to a Live Birth only** (decided 2026-12-09, like Android's "weight required" rule): a
  configured minimum never blocks recording a small stillbirth.
- **Congenital "Other" text** is required only when "Other" is the single pick, as in Android (`validateCongenital` 600-611).

- **HLD §10 analytics columns** `captured_at_stage` and `deployment_variant` (descriptive, "Stage 3 captures"): **not added**.
  Android and the repo have neither, and adding them needs a migration and a backend change. Decided 2026-12-09: skip until
  the backend confirms; the HLD item stays open.
- **Active-labour time in Nepal:** Android reads a patient attribute first; confirm whether Nepal visits carry the Admission
  obs here.
- **Mother deceased + "Labour completed":** Android still starts the postpartum cards; same here. Parked until Stage 4 is plugged in.
- **The card schedule after `Stage3_Hour1_1`** (Hour1_2 onward) is Stage 4's.
- **Timeline chip** ("Stage 3" on the first postpartum card in Android): the Timeline already maps Stage 3 cards to its
  `earlyPostpartum` stage; the chip itself is not checked.
