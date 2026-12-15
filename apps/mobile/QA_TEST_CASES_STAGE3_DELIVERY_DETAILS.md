# QA test cases: Stage 3 delivery details (device test script)

Written for QA. Stage 3 is the **Delivery Details** form: the nurse ends Stage 2, fills three tabs, and saves once.
The expected results follow the legacy Android app (`whitelabel-master`), apart from the differences in section K and
the deviations listed in the code docs (`features/delivery-details/README.md`, ADR-0010).

Most cases are already covered by an automated unit test (column **Unit test**). The point of this script is to
confirm the real behaviour on a device. Cases marked **none — device only** cannot be covered by a unit test.

**Conventions**
- "Stage 4" in the app is the postpartum stage. In the data its cards are named `Stage3_*`, and the first one is `Stage3_Hour1_1`.
  On screen the step is called **Very Early PP**.
- Texts in quotes are the English texts of the app. Check them exactly.
- **Shown** is what the nurse sees. **Stored** is what is written to the database (always English, byte-identical to
  Android). They differ for a few answers (see F-02).
- Times are the device's local time. A saved date is stored as `dd/MM/yyyy` (Gregorian, also in Nepal), a saved time as `HH:mm`.
- Run unit tests: `npx jest apps/mobile/src/features/delivery-details apps/mobile/src/core/ui` from the repo root, and
  `npx vitest run` inside `packages/clinical-rules`, `packages/schemas` and `packages/services`.

---

## 0. Prerequisites and setup

**Devices.** One phone, one 8.7" tablet and one 11" tablet (Samsung Galaxy Tab A11). Use portrait unless a case says otherwise.
On the tablets note the real size first: `adb shell wm size` and `adb shell wm density`.

**Builds.** The Nepal and eZAZI (default) clients are the same app. Run each case set on both, the client is chosen at start:
`npm run start:nepal` (BS calendar) and `npm run start:default` (AD calendar). Use a **debug / dev build** for anything that
needs the database or the seed. Release builds block plain-http servers, so config tests need an https server.

**A visit in Stage 2, quickly.**
1. Start the app with `EXPO_PUBLIC_DEV_SEED=true` (dev builds only) and log in with your own QA account. **Never write a password
   in this file, a ticket or a screenshot.**
2. On Home press **Start live test patient visit (dev)**. This creates a dummy patient, an open visit and `Stage1_Hour1_1`.
   (The button **Open test patient timeline (dev)** opens the seeded patient with every card state; it is not a live visit.)
3. On the Timeline press **End First Stage**, choose **Move to Stage 2**. `Stage2_Hour1_1` is created at once.
4. The delivery form checks the delivery time against the visit's active-labour time. A seeded visit has none, so that check is
   skipped. For case B-07 use a real visit that has an **Admission** observation with an active-labour diagnosed time.
5. If you cannot use the seed, start a real visit through the app (admit a patient, record active labour) and do step 3.

**Inspecting stored data.** The database file is `localrecords.db` (expo-sqlite, normally in the app's `files/SQLite` folder; confirm
the path on your build). On a debuggable build:
`adb shell run-as org.intelehealth.ezazi ls files/SQLite`, then pull it with
`adb exec-out run-as org.intelehealth.ezazi cat files/SQLite/localrecords.db > localrecords.db` and open it with `sqlite3`.
Release builds are not debuggable, so `run-as` fails there. Queries used below (table names as in `src/core/db/schema`; confirm
if a name differs):
`select uuid, encounter_type_uuid, encounter_time, voided, sync from tbl_encounter where visituuid = '<visit>' order by encounter_time;`
`select conceptuuid, value, voided from tbl_obs where encounteruuid = '<encounter>';`
Concept names used in this script (for example `DATE_OF_DELIVERY`) are the app's constants for the concept ids in
`src/core/db/constants/obs.ts`. Wake-up log of the card engine: `adb pull /sdcard/Android/data/org.intelehealth.ezazi/files/card-wakes.log`.

**Airplane mode.** Pull down the quick settings and switch Airplane mode on (Wi-Fi and mobile data both off). Switch it off again
to let the app sync. The form works fully offline.

**Before every run:** note the visit, the nurse (visit holder) and the time you open the form. Take a screen recording for any
failed case.

---

## A. Entry to the form

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| EN-01 | Open the form | Timeline in Stage 2. Press **End Second Stage**, choose **Stage-3 & Early Postpartum**, confirm | The **Delivery Details** screen opens. No second confirmation is asked. The Timeline is behind it | `TimelineScreen.test.tsx` "End Second Stage: Stage-3 opens the delivery form for this visit, with no second confirmation (Android)" |
| EN-02 | Nothing written before Save | Open the form, fill nothing, then check the database | No `DELIVERY_OUTCOME_STAGE3` encounter, no `Stage3_Hour1_1`, visit not completed | `useTimelineViewModel.test.tsx` "End Stage 2 runs only in Stage 2; Stage-3 opens the delivery form without re-arming" |
| EN-03 | Other End Stage 2 choices | End Second Stage, choose Refer / Self discharge / C-section / ICU / Mother death / Other | They complete the visit as before. The delivery form does NOT open | `TimelineScreen.test.tsx` "only an openDeliveryForm answer opens the form" |
| EN-04 | Not the visit holder | Log in as a nurse who does not hold the visit, open the Timeline | End Second Stage does nothing for the delivery form. No form opens, nothing is written | `useTimelineViewModel.test.tsx` "writes nothing for a nurse who does not hold the visit, on a completed visit, or in another stage" |
| EN-05 | Completed visit | Open a visit that was already completed (referred) | No form opens | same as EN-04 |
| EN-06 | Already saved | After a saved delivery, go back to the Timeline | End Second Stage is no longer offered as Stage 2 (the visit is in the postpartum stage) | `timelineModel.test.ts` "a saved delivery makes the first postpartum card the highest: the strip shows Very Early PP" |
| EN-07 | Stale screen | Open the Timeline on two screens or leave it open while another action completes the visit, then press End Second Stage | Nothing opens or is written (the app re-reads the visit first) | `useTimelineViewModel.test.tsx` same as EN-04 |
| EN-08 | Form opened twice | If a delivery already exists (second device, or a double navigation) open the form again | The dialog **Delivery already recorded** / "The delivery details of this patient are already saved." appears, then the form closes. Nothing is written | `useDeliveryFormViewModel.test.tsx` "knows the visit already has a delivery (opened twice)" |
| EN-09 | Header | Look at the top of the form | Patient name, then `<EZ id> · <age> years · G<n>` (no age when unknown; `G-` when no gravida is recorded), a close (✕) button, the strip, the title **Delivery Details** and three tabs: **Women Delivery Details**, **Placenta & Membrane Delivery**, **Newborn Details** | `DeliveryDetailsScreen.test.tsx` "draws the patient, the four-step strip with Delivery Outcome active, the title and the three tabs"; `useDeliveryHeaderViewModel.test.tsx` |
| EN-10 | Strip while filling | Look at the 4-step strip | `1. Stage 1`, `2. Stage 2`, `3. Delivery Outcome` filled, `4. Very Early PP` not filled | `DeliveryDetailsScreen.test.tsx` "fills the first three strip bars and leaves the last one for after the save" |

---

## B. Tab 1 — Women Delivery Details

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| B-01 | First tab | Open the form | Tab 1 is open. Only **Next** is at the bottom, no Back. Fields: Date of delivery, Time of delivery (side by side), Mode of delivery, Perineal tear (Yes/No) | `DeliveryDetailsScreen.test.tsx` "starts on the first tab with Next alone, no Back"; "shows a date and its time side by side, for the delivery and for the placenta" |
| B-02 | Date picker (AD client) | Default client: tap the date field | Placeholder "Select Delivery date". A calendar opens on today. Pick a day: the field shows `DD MMM YYYY`. Days after today are disabled | `DateField.test.tsx` "disables days after maxDate (the future) and before minDate"; "shows an AD value as DD MMM YYYY" |
| B-03 | Date picker (BS client) | Nepal client: tap the date field | The calendar shows Bikram Sambat months and years. The field shows the BS date. The stored value is Gregorian `dd/MM/yyyy` (check in the database) | `DateField.test.tsx` "shows a BS value in BS while the value stays Gregorian"; "draws the BS month and still reports a Gregorian date" |
| B-04 | Date limits | Try a future date; try a day before the active-labour day (real visit) | The future day cannot be picked. A day before the active-labour day cannot be picked (config limit). Android's BS wheel had no max date; here the future is blocked | `useDeliveryFormViewModel.test.tsx` "limits the delivery date from the active-labour day to today, and the placenta date from the delivery date" |
| B-05 | Time picker | Tap the time field | Placeholder "Select time of delivery". A 24-hour picker (hours 00–23, minutes 00–59) with **Confirm**. The field shows `HH:mm` | `TimeField.test.tsx` "offers 24 hours and 60 minutes, zero-padded"; "reports HH:mm only on Confirm, then closes" |
| B-06 | Delivery time now / future | Pick today and the current minute, then Next ... Save | Error "Date of delivery cannot be a future date" (the current minute is rejected, the previous minute is accepted, as Android) | `validateDelivery.test.ts` "the current minute is rejected, the previous minute accepted (strictly before now to the minute)" |
| B-07 | Delivery before active labour | Real visit with active-labour diagnosed at 08:00. Pick delivery 08:00, then 08:01 | 08:00 (or earlier): "Date of delivery cannot be before or same as the active labor date". 08:01 is accepted. With no active-labour time on the visit the check is skipped | `validateDelivery.test.ts` "must be strictly after the active-labour time (08:00): equal fails, one minute later passes"; `deliveryRepository.test.ts` "refuses a delivery at or before the active-labour time (read from the Admission obs)" |
| B-08 | Mode of delivery list | Tap the field | A card list under the field with a search box ("Search mode of delivery"), five options in this order: Normal Vaginal Delivery; Normal Vaginal Delivery with Episiotomy; Ventouse Assisted Vaginal Delivery; Forceps Assisted Vaginal Delivery; Other | `SearchableDropdown.test.tsx` "opens the list, reports the pick and closes"; `deliveryData.test.ts` |
| B-09 | Mode search | Type "vent" in the search | Only "Ventouse Assisted Vaginal Delivery" stays. Type "zzz": a "nothing found" message | `SearchableDropdown.test.tsx` "filters the list by what is typed, and says so when nothing matches" |
| B-10 | Mode Other | Pick **Other** | A text box "Please specify" (placeholder "Enter details") appears. Empty: "This field is mandatory". Spaces only: also "This field is mandatory". After saving it is stored as `Other - <text>` | `validateDelivery.test.ts` "Mode Other needs its text"; "DEVIATION: a whitespace-only specify text counts as empty (Android accepts it)" |
| B-11 | Perineal tear Yes | Choose **Yes** | A **Degree of Perineal Tear** group appears: First Degree, Second Degree, Third Degree, Fourth Degree. Required | `DeliveryDetailsScreen.test.tsx` "shows the tear degree only after Yes, and clears it again after No" |
| B-12 | Perineal tear No clears | Yes, pick Second Degree, then No, Next to the end, Save, then check the database | The degree is gone from the screen. **No** `DEGREE_OF_PERINEAL_TEAR` observation is written (Android would have saved the stale degree) | `visibilityAndObs.test.ts` "degree after Yes then No"; `useDeliveryFormViewModel.test.tsx` "clears an answer whose input is no longer shown (the stale tear degree Android could save)" |
| B-13 | Next with a complete tab | Fill all of tab 1, press **Next** | Tab 2 opens | `DeliveryDetailsScreen.test.tsx` "moves Next, then Continue, then Save; Back appears from the second tab" |

---

## C. Tab 2 — Placenta & Membrane Delivery

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| P-01 | Tab 2 layout | Go to tab 2 | Fields: Placenta & membrane status, Date and Time of placenta delivery (side by side), Placental or cord abnormality, Medications for AMTSL. Buttons **Back** and **Continue** | `DeliveryDetailsScreen.test.tsx` "shows a date and its time side by side, for the delivery and for the placenta" |
| P-02 | Placenta status | Look at the two choices | Shown **Yes** and **Retained**. Stored `Complete` and `Retained` (check in F-02). No follow-up question for Retained | `deliveryData.test.ts`; `visibilityAndObs.test.ts` |
| P-03 | Both date and time are asked | Leave the date empty, or the time empty, press Continue | Each empty one says "This field is mandatory". (Figma shows only a time; Android needs both, so both are built) | `validateDelivery.test.ts` "an empty form lists the errors in Android's order" |
| P-04 | Placenta not after delivery | Delivery 10:00. Placenta 10:00, then 09:55 | "Time of placenta delivery must be after time of delivery" | `validateDelivery.test.ts` "same minute and earlier are \"not after delivery\"" |
| P-05 | Placenta 30-minute caution | Delivery 10:00. Placenta 10:30, then 10:31 | 10:30: no message. 10:31: a caution under the time: "Prolonged third stage: placenta delivered more than 30 min after birth. Monitor for PPH". The form can still be saved | `validateDelivery.test.ts` "30 minutes: no warning; 31: warning; 60: warning and still valid"; `useDeliveryFormViewModel.test.tsx` "shows under the placenta time when it is more than 30 minutes after the birth, and only then" |
| P-06 | Placenta 60-minute limit | Placenta 11:00 (60 min), then 11:01 | 11:00 is accepted (with the caution). 11:01: "Placenta delivery must be within 60 minutes of the delivery time" | `validateDelivery.test.ts` "60 minutes is allowed, 61 is too late" |
| P-07 | Placenta across midnight | Delivery 23:50 on day 1, placenta 00:10 on day 2 | Accepted (20 min). The date is part of the interval | `validateDelivery.test.ts` "past midnight: the date is part of the interval" |
| P-08 | Placenta in the future | Pick a placenta date/time after now | "Date and time of placenta delivery cannot be in the future". The current minute itself is allowed (Android's asymmetry with the delivery check) | `validateDelivery.test.ts` "a placenta after the current minute is in the future; equal to it is allowed (the asymmetry is Android's)" |
| P-09 | Abnormality optional | Leave Placental or cord abnormality unanswered, finish the form, Save | Saves. No `PLACENTA_CORD_ABNORMALITY` observation | `validateDelivery.test.ts` "the abnormality and the stillbirth type are optional"; `visibilityAndObs.test.ts` "skips empty values and the unanswered abnormality" |
| P-10 | Abnormality Yes | Choose **Yes** | A text box "Specify abnormality" ("Enter details") appears and is required (spaces only is also refused). Stored `Yes - <text>`. **No** is stored as `No` | `validateDelivery.test.ts` "an abnormality Yes needs its text" |
| P-11 | AMTSL list | Tap Medications for AMTSL | Search box "Search Medications". Eleven options in order: None; Oxytocin 10 IU intramuscular (IM); Oxytocin 10 IU slow intravenous (IV); Misoprostol 200 µg Oral; Misoprostol 400 µg Oral; Misoprostol 600 µg Oral; Tranexamic acid 1 g (100 mg/1 ml) slow intravenous (IV); Methylergometrine Injection; Carbetocin 100 µg intramuscular (IM); Carbetocin 100 µg intravenous (IV); Other. Rows are checkboxes, the list stays open after a pick | `SearchableDropdown.test.tsx` "lists the options as checkboxes and keeps the list open after a pick"; `deliveryData.test.ts` |
| P-12 | AMTSL picks shown | Pick two medicines | Both appear under the field, in the order picked, each with a remove (✕) button. Removing one removes only it | `SearchableDropdown.test.tsx` "shows the picks under the field, in order, each with a remove button" |
| P-13 | AMTSL click order | Pick Misoprostol 400, then Oxytocin IM, then Carbetocin IM. Save. Check the database | `MEDICATIONS_AMTSL` is `Misoprostol 400 µg Oral, Oxytocin 10 IU intramuscular (IM), Carbetocin 100 µg intramuscular (IM)`: joined with `, `, in the order tapped | `SearchableDropdown.test.tsx` "keeps click order: a new pick goes last"; `storageEncoding.test.ts` "joins the picks with \", \" and appends the free text to the WHOLE string" |
| P-14 | AMTSL None exclusive | Pick Oxytocin IM, then **None**; then pick Misoprostol 200 | None replaces the others; another pick then replaces None. They never stay together | `SearchableDropdown.test.tsx` "None replaces the rest, and another pick replaces None"; `validateDelivery.test.ts` "AMTSL None together with another medication is refused (exclusive)" |
| P-15 | AMTSL Other | Pick **Other** (with or without other medicines) | A text box "Please specify" appears and is required. Stored: the whole list, then ` - <text>` once at the end, for example `Oxytocin 10 IU intramuscular (IM), Other - rare drug` | `validateDelivery.test.ts` "AMTSL Other (anywhere in the list) needs its text"; `storageEncoding.test.ts` "matches the Android reference" |
| P-16 | AMTSL mandatory | Leave empty, Continue | "This field is mandatory" under the field | `validateDelivery.test.ts` "an empty form lists the errors in Android's order" |

---

## D. Tab 3 — Newborn Details

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| N-01 | Live Birth layout | Go to tab 3 and choose **Live Birth** | Fields in order: Type of birth, Sex, APGAR score at 1 minute, APGAR score at 5 minutes, Resuscitation, Birth weight (in grams), Skin-to-skin contact, Breastfed within 1 hour of delivery, Gestation (weeks), Congenital anomalies (captions shown in capitals). The bottom bar shows **Back** and **Save** | `DeliveryDetailsScreen.test.tsx` "starts on the first tab ... the live-birth inputs show, the stillbirth type does not"; `visibilityAndObs.test.ts` "Live Birth shows the five live-only inputs" |
| N-02 | Stillbirth layout | Choose **Stillbirth** | The live-only inputs (APGAR 1 and 5, Resuscitation, Skin to skin, Breastfeeding) disappear. **Type of Stillbirth** (Fresh / Macerated) appears. Sex, Birth weight, Gestation and Congenital anomalies stay | `DeliveryDetailsScreen.test.tsx` "a Still Birth swaps the live-birth inputs for the stillbirth type" |
| N-03 | Switch birth type back | Live Birth, fill APGAR and weight, switch to Still Birth, switch back, Save | Live-only answers typed before the switch are cleared (nothing stale is saved) | `visibilityAndObs.test.ts` "live-only values after switching to Stillbirth"; "the stillbirth type after switching back to Live Birth" |
| N-04 | Stillbirth type optional | Still Birth with no type picked, finish, Save | Saves. Stored birth type is `Stillbirth`. With a type: `Stillbirth-Fresh` or `Stillbirth-Macerated` (a hyphen, no spaces). A Live Birth is stored as `Live Birth` | `storageEncoding.test.ts` "writes Stillbirth-Fresh / Stillbirth-Macerated with a hyphen and no spaces" |
| N-05 | Sex | Look at the choices | Female, Male, Ambiguous. Required for both birth types | `validateDelivery.test.ts` "sex is needed for a Stillbirth too" |
| N-06 | APGAR grid | Look at the two APGAR groups | Each is 11 chips, 0 to 10, in two rows (0–5 over 6–10 on a tablet). 0 is a real answer (pick 0, it stays selected). Required for a Live Birth. The "Apgar range is invalid" message cannot be reached with the chips | `NumberChipGrid.test.tsx` "draws 0–10 as two rows ..."; "can start again at 0 (the first option is a real value)"; `validateDelivery.test.ts` "accepts 0 and 10; rejects 11, -1, text and padded values" |
| N-07 | Resuscitation, skin to skin, breastfeeding | Look at each | Yes / No chips, required for a Live Birth, not shown for a Still Birth | `visibilityAndObs.test.ts` |
| N-08 | Birth weight digits only | Type "12a3." in the weight box | Only digits stay (`123`). At most 5 digits. Nothing else can be typed | `DeliveryDetailsScreen.test.tsx` "keeps digits only in the birth weight" |
| N-09 | Birth weight, no config | No admin bounds (default setup). Enter 1 and 99999 | Both accepted (Android has no range) | `validateDelivery.test.ts` "no bounds: any weight passes, as in Android" |
| N-10 | Birth weight with admin bounds | Config sends min 300, max 7000 (see I-07). Live Birth: 299, 300, 7000, 7001 | 299 and 7001: "Birth weight must be between 300 and 7000 g" (or "at least 300 g" / "at most 7000 g" when only one bound). 300 and 7000 accepted | `validateDelivery.test.ts` "min only, max only, both, with the boundaries inclusive"; `useDeliveryFormViewModel.test.tsx` "applies an admin's birth weight limits on Save (Live Birth) and hands them to the save" |
| N-11 | Bounds do not block a stillbirth | Same bounds, Still Birth, weight 100 | Accepted. A Still Birth may also leave the weight empty | `validateDelivery.test.ts` "does NOT apply to a Stillbirth"; "an empty weight is the mandatory error, not outOfRange; a Stillbirth may leave it empty" |
| N-12 | Gestation | Look at the choices | Label "Gestation (weeks)". Four choices shown: Full - Term, Pre term, IUGR, Post Term. Stored `Full-term`, `Pre-term`, `IUGR`, `Post-term` (a category, not weeks, as Android). Required for a Live Birth; for a Still Birth it stays on screen but may stay empty | `deliveryData.test.ts`; `visibilityAndObs.test.ts` "the always-on inputs are always shown, including birth weight and gestation for a Stillbirth" |
| N-13 | Congenital anomalies Yes | Choose **Yes** | A search list "Search anomalies" appears with ten options: Oro-facial clefts (Cleft lip/cleft palate); Neural tube defects; Congenital talipes equinovarus (CTEV/Clubfoot); Limb reduction defects; Hypospadias; Exomphalos; Omphalocele; Gastroschisis; Imperforate anus; Other. Multi-select. At least one is required | `validateDelivery.test.ts` "a congenital Yes needs a type, and a lone Other needs its text (A 600-611)" |
| N-14 | Anomaly Other | Pick only **Other** | A text box "Please specify" is required. If Other is picked with other anomalies the text is not required (as Android) | same as N-13 |
| N-15 | Anomaly stored text | Save with Hypospadias + Other + text `rare` | Stored exactly `{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["Hypospadias", "Other"], "other_text": "rare" }` (the key is repeated on purpose, for the web). **No**: `{ "CONGENITAL_ANOMALY": "No" }` | `storageEncoding.test.ts` "Yes: the key TWICE, then other_text, exactly as Android writes it" |
| N-16 | Anomaly clears on No | Yes, pick types, then No, Save | No anomaly list or text is saved, only the No form | `visibilityAndObs.test.ts` "anomaly types and text after Yes then No" |

---

## E. Tabs, Next and validation

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| VAL-01 | Next checks its own tab only | Leave tab 1 empty, press Next | The form stays on tab 1. Each empty required input says "This field is mandatory". The tab title shows the error count (for example **Women Delivery Details (4)**). Other tabs show no errors yet | `DeliveryDetailsScreen.test.tsx` "an empty first tab will not move on: its inputs say \"This field is mandatory\" and the tab shows the count"; `useDeliveryFormViewModel.test.tsx` "stays put on an empty first tab, counts its errors, and leaves the other tabs alone" |
| VAL-02 | Scroll to first error | Long tab (tab 3 on a phone), leave an early input empty and a later one filled, press Save | The screen scrolls to the first input with an error | none — device only (the view model test checks it asks to scroll: "with errors on the way, saves nothing, opens the first tab in error and asks to scroll to it") |
| VAL-03 | Errors clear as you fix them | After VAL-01 fill an input | Its error goes away at once. The tab count drops | `useDeliveryFormViewModel.test.tsx` "a fixed input's error goes away at once once its tab was tried" |
| VAL-04 | Tab 2 checks the placenta | Complete tab 1, Next, leave the placenta status empty, press Continue | Stays on tab 2 with errors | `useDeliveryFormViewModel.test.tsx` "asks for the later tabs' inputs only when they are reached: a Continue on tab 2 checks the placenta" |
| VAL-05 | Back keeps answers | Fill tab 1, Next, Back | Tab 1 still shows every answer. Back never appears on tab 1 | `useDeliveryFormViewModel.test.tsx` "Back moves one tab and never past the first" |
| VAL-06 | Tab tap | Tap another tab title directly | The tab opens. Nothing is saved or lost | none — device only |
| VAL-07 | Last-tab error elsewhere | Complete tab 3 but leave a tab 1 input empty, press Save | Nothing is saved. The form opens the first tab with an error | `DeliveryDetailsScreen.test.tsx` "a last-tab error opens the tab it is on and writes nothing"; `useDeliveryFormViewModel.test.tsx` "jumps back to the first tab in error when the last tab is fine" |
| VAL-08 | Several errors order | Empty form, go straight to tab 3 and press Save | Errors appear on every tab. The first tab with an error opens | `validateDelivery.test.ts` "an empty form lists the errors in Android's order, the first being the one Android shows" |
| VAL-09 | Button labels | Look at the bottom bar on each tab | Tab 1 **Next**. Tab 2 **Back** + **Continue**. Tab 3 **Back** + **Save** (Figma's tab 3 button was not readable; Save was chosen) | `useDeliveryFormViewModel.test.tsx` "opens on the first of the three tabs, Next there and Continue then Save" |

---

## F. Save

Use a complete **Live Birth** form for F-01 to F-08, and a **Still Birth** form for F-09.

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| SV-01 | Save success | Fill everything correctly, press **Save** | Message "Delivery outcome details saved successfully". The form closes and the Timeline opens. No leave dialog is asked | `DeliveryDetailsScreen.test.tsx` "saves once with Android's stored values, says so, and goes back to the Timeline"; "leaving after the save does not ask again" |
| SV-02 | Encounter | Check the database | Exactly one new `DELIVERY_OUTCOME_STAGE3` encounter for the visit (type id `c5f95c0f-a499-4792-9ee0-ff138d8df425`), `voided` 0, `sync` dirty, with the time at which the form was **opened** | `deliveryRepository.test.ts` "saves a Live Birth the way Android does: delivery encounter, obs, first postpartum card, flags" |
| SV-03 | Observations (Live Birth) | List the encounter's observations | One per answered input: DATE_OF_DELIVERY (`dd/MM/yyyy`), TIME_OF_DELIVERY (`HH:mm`), MODE_OF_DELIVERY, PERINEAL_TEAR, DEGREE_OF_PERINEAL_TEAR (only after Yes), PLACENTA_MEMBRANE_STATUS (`Complete`/`Retained`), PLACENTA_DELIVERY_DATE, PLACENTA_DELIVERY_TIME, PLACENTA_CORD_ABNORMALITY (if answered), MEDICATIONS_AMTSL, BIRTH_TYPE, SEX, GESTATION, APGAR_1_MIN, APGAR_5_MIN, BIRTH_WEIGHT, SKIN_CONTACT, BREASTFED_FIRSTHOUR, CONGENITAL_ANOMALY, RESUSCITATION. Values trimmed. Empty answers write no row. `comment` empty | `visibilityAndObs.test.ts` "a Live Birth writes Android's obs in its order"; `deliveryRepository.test.ts` |
| SV-04 | First postpartum card | List the visit's encounters | A new encounter named `Stage3_Hour1_1` with a `NORMAL` marker observation, timed at the Save. It is newer than the delivery encounter | `deliveryRepository.test.ts` (same test); `postpartumStart.test.ts` "starts Android's Stage3_Hour1_1 with the NORMAL marker, Decision Pending false and VISIT_RISK 0" |
| SV-05 | Visit flags | Read the visit attributes | `DECISION_PENDING` = `false`. `VISIT_RISK` = `0`. The visit is marked for sync only when `DECISION_PENDING` actually changed (it was not already `false`), as Android | `deliveryRepository.test.ts` (same test) |
| SV-06 | Double tap | Fill the form, double-tap **Save** quickly | One delivery encounter and one `Stage3_Hour1_1` only. The Save button is disabled while saving | `useDeliveryFormViewModel.test.tsx` "a second tap while the first is saving writes nothing more"; `deliveryRepository.test.ts` "a second save writes nothing (double tap): the first one wins" |
| SV-07 | Offline save, then sync | Airplane mode on. Save a delivery. Check the database, then switch Airplane mode off and wait for the sync (or trigger it) | Saved offline with no error. After the connection returns the encounters sync (sync flag cleared, no duplicates on the server) | none — device only (flags: `deliveryRepository.test.ts`) |
| SV-08 | Failed save keeps input | Force a failure (dev build: block the database write, or fill the device storage) and press Save | Dialog **Not saved** / "The delivery details could not be saved. Please try again." The form stays open with every answer. Nothing half-written is in the database. Saving again works | `DeliveryDetailsScreen.test.tsx` "a failed save says \"Not saved\" and keeps what was typed"; `deliveryRepository.test.ts` "rolls everything back when a late step fails" and "... when the obs insert fails (the encounter row must not stay)" |
| SV-09 | Still Birth stored values | Save a Still Birth form (type Fresh) | Obs written: the shared ones, BIRTH_TYPE `Stillbirth-Fresh`, BIRTH_WEIGHT (if typed), CONGENITAL_ANOMALY. **Not** written: APGAR 1 and 5, RESUSCITATION, SKIN_CONTACT, BREASTFED_FIRSTHOUR. `Stage3_Hour1_1` is still created (maternal care continues) | `deliveryRepository.test.ts` "a Stillbirth writes only the Stillbirth obs"; `visibilityAndObs.test.ts` "a Stillbirth writes only the shared obs plus birth weight and the anomaly" |
| SV-10 | Visit already has a delivery | See EN-08 | Nothing is written | `deliveryRepository.test.ts` "is alreadySaved when the old row is not voided and has obs: nothing is written" |
| SV-11 | Old empty delivery row | Use a visit that has a voided or empty `DELIVERY_OUTCOME_STAGE3` row (for example from the Android app) | Saving works. The new observations belong to the new encounter, never to the old row | `deliveryRepository.test.ts` "saves when the old row is voided: the new obs belong to the new encounter row"; "saves when the old row has no obs" |
| SV-12 | Logged-out writer | Let the session expire (or log out in another way) while the form is open, press Save | "Not saved" dialog, no crash | `useDeliveryFormViewModel.test.tsx` "no logged-in writer is a failed save, not a crash" |

---

## G. Leaving without saving

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| LV-01 | Back button | Type something, press the system Back | Dialog "Are you sure you want to go back?" / "The delivery details you entered will not be saved." with **Cancel** and **Yes** | `DeliveryDetailsScreen.test.tsx` "asks first, and stays if the nurse says Cancel" |
| LV-02 | Cancel stays | Press Cancel in the dialog | The form stays with every answer | same |
| LV-03 | Yes discards | Press Yes | The form closes and the Timeline opens. Nothing is saved (check the database) | `DeliveryDetailsScreen.test.tsx` "Yes discards the form and carries on with the navigation that was stopped" |
| LV-04 | Close (✕) | Press ✕ in the header | Same dialog and behaviour as Back | `DeliveryDetailsScreen.test.tsx` "the ✕ in the header leaves like Back does" |
| LV-05 | Nothing typed | Open the form, press Back at once | The dialog is still asked (Android asks even when nothing was entered) | `DeliveryDetailsScreen.test.tsx` "asks first" |
| LV-06 | Cancel returns to the running stage | After LV-03 look at the Timeline | Still in Stage 2: same cards, the strip shows Stage 2 active, End Second Stage still offered | none — device only |
| LV-07 | App killed while open | Open the form, fill half, kill the app from the recents list, reopen | The form is gone and starts empty if opened again. Nothing was saved. Stage 2 cards run normally again (see H-03) | none — device only |
| LV-08 | Phone call / app in background | Open the form, answer a call or switch apps, return | The form and its answers are still there | none — device only |
| LV-09 | Rotation | Fill part of the form, rotate the tablet | Answers stay; the open dropdown or picker closes or stays without breaking | none — device only |

---

## H. Interplay with the card engine and the Timeline

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| CE-01 | Cards pause while the form is open | Be in Stage 2 with the next card due in 2 minutes. Open the form and wait 5 minutes | No new Stage 2 card is created, no Decision Pending, no missed marker, no notification or alarm for this visit while the form is open. (Other visits are not affected) | `deliveryFormGate.test.ts`; `useDeliveryFormViewModel.test.tsx` "holds the visit's Stage 1/2 cards on open and lets them go when the form goes away" |
| CE-02 | Resume after cancel | After CE-01 leave the form (Back, Yes) | The due card is created right after, and the schedule continues from it (one card, no backfill) | `deliveryFormGate.test.ts` "Form cancelled or closed" cases |
| CE-03 | Stage 2 limit while open | In the last minutes of Stage 2 (before `Stage2_Hour5_4` + 15 min) keep the form open past the limit, then leave | Decision Pending is not set while the form is open; it is set after it closes | `deliveryFormGate.test.ts` |
| CE-04 | Two forms, one visit | Open the form, navigate so a second copy opens (double tap on End Second Stage), close one | The visit stays paused until both are closed | `deliveryFormSession.test.ts` "two sessions for one visit: closing the first keeps the visit held" |
| CE-05 | No Stage 1/2 card after save | Save the delivery, then wait through two Stage 2 intervals (15 min each) | No `Stage2_*` card is created, no Decision Pending, no alarm, no notification. The first postpartum card is not marked missed | `afterDelivery.test.ts` "creates no card at any later time, so Stage 1 and Stage 2 do not resume and no later postpartum card appears"; "does not mark the new first postpartum card missed" |
| CE-06 | No later postpartum cards | Wait an hour after the save | Only `Stage3_Hour1_1` exists. Later postpartum cards are not built yet (Stage 4 work) | `afterDelivery.test.ts` (same) |
| CE-07 | Strip after save | Open the Timeline after a save | `1. Stage 1`, `2. Stage 2`, `3. Delivery Outcome` filled and `4. Very Early PP` active | `timelineModel.test.ts` "a saved delivery makes the first postpartum card the highest: the strip shows Very Early PP" |
| CE-08 | First postpartum card | Look at the Timeline | The newest card is a pending card under its own heading ("Very Early PP"; Android shows a "Stage 3" chip, see K-04). It cannot be opened or filled yet | `timelineModel.test.ts` "gets its own stage heading"; `timelineReader.test.ts` "hides the delivery encounter and shows the first postpartum card last, opening nothing" |
| CE-09 | Delivery encounter hidden | Look at the Timeline cards | There is no card for the delivery encounter itself; only the Stage 1, Stage 2 cards and the first postpartum card | `encounter.test.ts` "hides the Stage 3 delivery encounter from the timeline (it is not a card, as Android)" |
| CE-10 | Stage 2 cards stay readable | Open a Stage 2 card after the save | Opens read-only (the visit is past Stage 2) | none — device only |
| CE-11 | End Second Stage after save | Look at the End button after the save | The Stage 2 end action is gone. The postpartum "End Third Stage" action is shown but does nothing yet (Stage 4) | `useTimelineViewModel.test.tsx` "End Stage 2 runs only in Stage 2" |

---

## I. Admin config

Server config can change labels and some rules. Use a test server with your own admin account. To rebuild a document quickly, start
from the example document in `packages/schemas/examples/publishedConfig.example.json`.

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| CF-01 | Label override | Config renames "Resuscitation" label | The form shows the new text, in the language selected | `stage3.test.tsx` "applies a label override and follows the language" |
| CF-02 | Option label change | Config renames option "Retained" to another text | The label changes. The stored value stays `Retained` (check in F) | `stage3Locks.test.ts` "lets a document change only the label of an option" |
| CF-03 | Option value change | Config tries to change an option's stored value or add a value | The change is ignored. The Android value is stored | `stage3.test.tsx` "ignores a renamed option value: the Android stored value stays" |
| CF-04 | Hide a locked field | Config hides Date of delivery (or any locked Stage 3 field) | The field stays on screen. The rest of the config is still applied | `stage3.test.tsx` "ignores hiding a Stage 3 input: it stays shown and the rest of the document is used (field-level tolerance)" |
| CF-05 | Un-mandatory a locked field | Config marks Mode of delivery as not mandatory | It stays mandatory | `stage3.test.tsx` "keeps a locked-mandatory input mandatory when the document makes it optional" |
| CF-06 | Make an optional field mandatory | Config marks "Placental or cord abnormality" mandatory | It is required: Continue shows "This field is mandatory" and the tab count includes it | `stage3.test.tsx` "lets an admin make an input Android leaves optional mandatory"; `useDeliveryFormViewModel.test.tsx` "asks for an optional input an admin made mandatory, and counts it on its tab" |
| CF-07 | Birth weight bounds | Config sends `min 300`, `max 7000` for birth weight | N-10 and N-11 | `birthWeight.test.ts`; `stage3.test.tsx` "applies a server min, a max, and both" |
| CF-08 | One bad field skipped | Config has one bad field (for example birth weight min 7000, max 300) and a valid label change elsewhere | The bad field's limits are ignored (no range), the label change IS applied, the config is accepted, the app keeps working | `birthWeight.test.ts` "min not below max drops only the birth weight range (both bounds): the document is used, no limit applies"; `fieldTolerance.test.ts` "bad fields on different screens ... are each put back" |
| CF-09 | Whole-document faults | Send a document that is not an object / has an unsupported `schemaVersion` / `configVersion` 0 / a bad `profile` block / is larger than 1 MiB | The whole document is refused. The last good config (cache) keeps working. Nothing is deleted | `fieldTolerance.test.ts` "not an object, unsupported schemaVersion, bad configVersion"; "a wrong profile block is document-level" |
| CF-10 | Offline / unconfigured | Airplane mode, fresh install with no cached config (or a server with nothing published) | The form works from the built-in default: all inputs shown, locked ones mandatory, no birth weight range | `stage3.test.tsx` "Stage 3 config, bundled Android document only (offline, no server config)" |
| CF-11 | Cached config | Receive a config, then go offline and restart the app | The cached config is used (labels still overridden) | `stage3.test.tsx` "applies a cached document the same way (the cache path sets the same store)" |
| CF-12 | Config changes while the form is open | Open the form, then publish a new config and let the app fetch it | The open form keeps the config it opened with. The next form uses the new one | `stage3.test.tsx` "keeps the config the form opened with inside <PinnedConfig>" |
| CF-13 | Client profiles | Run CF-01, CF-10 on the Nepal and the default client | Same Stage 3 behaviour on both (only the calendar differs) | `stage3.test.tsx` "is the same for the Nepal and the default client (no per-client Stage 3 values)" |

---

## J. Layout and accessibility

None of these have a unit test for the real look. They are **none — device only** unless a test is named.

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| LY-01 | Phone portrait | Open all three tabs on the phone | Everything readable, no overlap, the bottom bar stays on screen, the strip fits |
| LY-02 | 8.7" tablet | Same on the 8.7" tablet | Figma-like layout: date and time side by side, APGAR 0–5 over 6–10 |
| LY-03 | 11" tablet | Same on the 11" tablet | Same, no stretched controls |
| LY-04 | Landscape | Rotate each device | Still usable (portrait is the design). Nothing is cut off |
| LY-05 | Keyboard and dropdown | Open the Mode of delivery list, type in the search with the keyboard open | The card is placed below the field, or above it if there is no room. The search box and the options stay visible |
| LY-06 | Keyboard and text | Tap "Please specify" / the weight box | The box is lifted above the keyboard and can be scrolled into view |
| LY-07 | Large font | Android Settings, set font size and display size to the largest | Labels wrap, no clipped buttons. Tab titles still readable |
| LY-08 | Dark mode / high contrast | Turn dark mode on, if the app supports it | Note the result (unknown whether supported) |
| LY-09 | TalkBack | Turn TalkBack on and go through each tab | Every input has a spoken label and its state (selected, error). Chips are announced as radio buttons or checkboxes. Error texts are announced. The AMTSL picks are described to the reader | `SearchableDropdown.test.tsx` "describes the picks to a screen reader" (the rest: device only) |
| LY-10 | Touch size | Try tapping chips and buttons with a finger | Targets are easy to hit. Known gap: control height is 44 on a phone, below 48 dp (see UI_CONVENTIONS) |
| LY-11 | Long names | A patient with a very long name | The header does not overlap the buttons |
| LY-12 | Speed | Open each tab and the lists on the oldest tablet | Opening a dropdown, a picker and switching tabs feel instant (no visible delay) |

---

## K. Known gaps (not testable yet, or different on purpose)

| ID | What | Notes |
|---|---|---|
| K-01 | Header buttons **View LCG** and **Postpartum Report** | Figma shows them. They are not on the form because the screens do not exist yet (Android shows the report only after a delivery is saved) |
| K-02 | Stage 4 pieces | Later postpartum cards (`Stage3_Hour1_2` onward), End Third Stage (the button does nothing), SOS after a delivery (disabled), the postpartum report and summary screen, edit mode. All planned with Stage 4 |
| K-03 | **Delayed cord clamping done** (Figma, Newborn tab) | Not built: Android has no such field. It needs a new concept id, a backend change and clinical sign-off |
| K-04 | Stage heading wording | Android shows a "Stage 3" chip on the first postpartum card. The app shows "Very Early PP" following Figma. To be confirmed |
| K-05 | Placenta date | Figma shows only a time. The app asks for date and time, as Android |
| K-06 | Edit after save | Not possible (same as Android). Figma has an Edit button; it is a later phase |
| K-07 | Twins | One baby per visit, as Android |
| K-08 | Mother deceased + "Labour completed" | Same as Android (postpartum starts); to be decided with Stage 4 |
| K-09 | Pixel match to Figma | Not done yet: the Figma tool was rate-limited. Open points are in `features/delivery-details/README.md` ("Figma TODO"): exact colours, fonts and radii, dropdown card look, calendar and time sheets, error and dialog looks, third tab's button, phone and 11" layout |
| K-10 | Translations | New texts are English only (`hi` and `ne` files are empty) |
| K-11 | Active-labour time on Nepal visits | Read from the Admission observation only. If a Nepal visit has none, the "after active labour" check is skipped silently. Check on a real Nepal visit (B-07) |
| K-12 | HLD analytics columns `captured_at_stage`, `deployment_variant` | Not added (Android has none; backend to confirm) |

---

## L. Smoke test (about 15 minutes, 10 cases)

Run on the default client with one 8.7" tablet in a dev build. Everything must pass before a build goes to field testing.

| # | Case | Do | Pass when |
|---|---|---|---|
| 1 | EN-01 | End Second Stage, choose Stage-3 & Early Postpartum | The Delivery Details form opens, strip step 3 active |
| 2 | VAL-01 | Press Next on the empty tab 1 | Errors "This field is mandatory", tab count shown, stays on tab 1 |
| 3 | B-02, B-05 | Pick a date and a time | Field shows `DD MMM YYYY` and `HH:mm`; future days disabled |
| 4 | B-10, B-12 | Mode Other + text; tear Yes, degree, then No | Text required; degree disappears |
| 5 | P-05, P-06 | Placenta 31 min then 61 min after delivery | Caution at 31, error at 61 |
| 6 | P-13, P-14 | AMTSL: pick three, then None | Click order kept; None replaces the rest |
| 7 | N-02, N-08 | Still Birth, then Live Birth; type letters in weight | Right fields shown; digits only |
| 8 | LV-01, LV-03 | Back, then Yes | Dialog text correct; Timeline shows Stage 2 running |
| 9 | SV-01 to SV-05 | Complete a Live Birth form and Save | Saved message; delivery encounter + `Stage3_Hour1_1` with NORMAL; DECISION_PENDING false, VISIT_RISK 0 |
| 10 | CE-05, CE-07, SV-06 | After the save wait 15+ min; double-tap Save on a second visit | No Stage 2 card; strip shows Very Early PP; one save only |

---

## M. Defect report template

Copy this for every failed case.

```
Title:            <short summary>
Case ID:          <for example P-06>
Build:            <version, debug/release, client: Nepal / default>
Device:           <model, Android version, screen size, phone / 8.7" / 11">
Visit / nurse:    <visit id (not the patient's name)> / <nurse holding the visit>
Time:             <date and time it happened, device clock>
Steps:            1.
                  2.
                  3.
Expected:         <from the case>
Actual:           <what happened, exact message text>
Data check:       <database rows seen (encounter, obs values), or "not checked">
Frequency:        <always / sometimes / once>
Evidence:         <screen recording, screenshot (no patient data or passwords), card-wakes.log if cards are involved>
Severity:         <blocker: data lost or wrong / major: flow blocked / minor: look or text>
```

Never paste passwords, tokens or real patient data into a defect report.
