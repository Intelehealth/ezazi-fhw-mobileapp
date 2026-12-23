# Parked: questions for the sheet's owners

Status: **parked** on 2026-11-26. Nothing here blocks the next steps. Until each item is answered, the bundled default (`apps/mobile/src/core/config/published/runtime/default.json`) keeps the choice noted against it (Android, unless the item says otherwise). When an item is answered, update that file and the example response in `packages/schemas/examples/`, then delete the item here.

Source: the "eZazi_Configurability_Matrix" sheet, audited against the response document on 2026-11-26. Blockers that need a backend or clinical decision stay in [README.md](README.md#audit-open-items).

## Doubts about the sheet

1. **NICU handling and ABDM.** Config Key tier T6 lists them as module switches, but neither exists in Android (NICU only appears as a Newborn-status option). They are left out until someone defines what they switch.
2. **Derivations: fixed or configurable?** T7 says "derivation structure" is not configurable, but Cross-field Rules make the gravida formula and the EDD method configurable. The JSON follows Cross-field Rules.
3. **Action thresholds.** Baseline FHR asks for "alert / action thresholds" (two bands), and blood loss mentions 500 and 1000 mL. Android has a single alert band, so the JSON has one band. A second band needs a design decision.
4. **More than one newborn.** Cross-field Rules row 2 assumes multi-gestation, but the Stage 3 form records one newborn (`repeat.maxCount: 1`). Twins need the newborn section to repeat.
5. **AMTSL dose units.** The sheet asks for "dose units" on AMTSL, but Android options embed the dose in the text ("Oxytocin 10 IU IM"). The JSON keeps the text options.
6. **End second stage.** The sheet says "Options list & checkbox selection" and gives "Other reason" option-list rules. Android has single-choice outcomes and a free-text reason. The JSON follows Android.
7. **Fields Android has that the sheet doesn't list:**
   - Visit Details: gravida, labour onset, rupture status, "Other" risk factor, "Other" hospital. These are added to the JSON.
   - End Stage referral details: refer type, hospital, doctor name, note. These are not in the JSON yet.

## Where the sheet does not match Android's current code

- **Gravida.** The sheet says "para + 1". Android already computes `births + miscarriages + 1` (`AdmissionDataActivity.kt`), which is the standard definition the sheet asks to confirm.
- **Parity vs age.** The sheet says "not implemented". Android already shows a soft warning when `births + miscarriages > age − 12`. That is the sheet's formula with `minAgeFirstPregnancy: 12` and `minInterPregnancyMonths: 12`, which are the defaults used here.
- **Newborn respiratory rate.** The sheet says "Nepal runs 10–98 against a default of 10–80". Android uses 10–98 for the newborn in every build, and 10–80 for the woman (`ValidationConstants.kt`). The note seems to mix up the two rows; the JSON follows Android.
- **Gestation.** The sheet calls it "Gestation (weeks)" with an "allowed week range". Android records a category (Full-term, Pre-term, IUGR, Post-term), not weeks. A week range needs a new field, not just a config value.
- **Ruptured membranes date.** The Visit Details tab gives its minimum as "NA", but Cross-field Rules row 7 and Android both use EDD − 4 weeks.

8. **Stage 3 switch dropped (2026-12-01, module owner).** Config Key T6 lists Stage 3 as a module switch. Stage 3 is where the birth is recorded, so the app keeps it always on: only its fields are configurable. The response has no `features.stage3`; the sheet's row should say so.
9. **Which fields may be hidden (2026-12-02, module owner).** Config Key T2 lists "Visibility" for field presentation in general, but on the Setup, Registration and Visit Details tabs only six rows allow it: Setup Location, Middle Name, Address Line 2 ("number of lines shown"), Postal code, Hospital ID and Bed number. The app follows the rows (`HIDEABLE_FIELDS`); every other field stays shown. Please confirm the rows are the rule, and add "Visibility" to any row that should be hideable. *(2026-12-23: Setup Location is no longer hideable or optional in the app, because the device's setup key and every sync depend on it; its Matrix row must follow.)*

## Asks for the sheet

- Add the Visit Details fields that Android needs in order to save: `gravida`, `labourOnset`, `ruptureMembraneStatus`, `riskFactorsOther`, `hospitalMaternityOther`.
- Decide whether to add the End Stage referral details (refer type, hospital, doctor name, note).
- Fix the newborn respiratory-rate note and the "NA" minimum for the ruptured-membranes date (see above).
