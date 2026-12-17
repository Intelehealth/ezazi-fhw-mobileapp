# QA test cases: Stage 1 and the card generation engine

Written for QA. Every case below is already covered by an automated unit test (column **Unit test**). QA can
re-run it on a device to confirm the real behaviour. The expected results follow the legacy Android app.

**Conventions**
- Times are minutes after the **newest card's time**, not after the visit started (rolling schedule).
- "Stage 4" in the app is the postpartum stage. Its cards are named `Stage3_*` in the data.
- Run unit tests: `npx jest packages/clinical-rules apps/mobile/src/core/services` from the repo root.

---

## A. Card generation engine

### A1. Schedule (Stage 1 and 2)

| ID | Scenario | Steps | Expected | Unit test |
|---|---|---|---|---|
| CG-01 | Stage 1 first card | Start a Stage 1 visit | `Stage1_Hour1_1` exists, no NORMAL marker, no privacy notice | stageStart |
| CG-02 | No card before 30 min | Wait 29 min 59 s | No new card | scanStartedVisit, scan |
| CG-03 | Second card at 30 min | Wait to 30:00 | `Stage1_Hour1_2` created; unfilled first card is marked missed | scanStartedVisit |
| CG-04 | Card sequence | Keep waiting | 30 cards in all, 30 min apart, `Stage1_Hour1_1` to `Stage1_Hour15_2`, 2 per hour | schedule |
| CG-05 | Card gets NORMAL marker | Open a generated card | Marker NORMAL, written as the logged-in provider and user | scan |
| CG-06 | Rolling schedule | Let one card be generated late | Next card is 30 min after that card's real time, not after the planned time | decideNextStep, scanStartedVisit |
| CG-07 | No backfill | Keep the app closed/device off for 2 h, then open | Exactly one card is created, not four | decideNextStep |
| CG-08 | No duplicates | Trigger scans repeatedly at the same minute | Card is created once | scan |
| CG-09 | Exact due moment | Scan at the exact due second | Card created (no off-by-one minute) | scan |
| CG-10 | Stage 1 limit | Reach `Stage1_Hour15_2` + 30 min | Decision Pending is set once, visit marked for sync, no more cards | scan, decideNextStep |
| CG-11 | Stage 2 schedule | End Stage 1 with "Stage 2" | `Stage2_Hour1_1` created at once, with NORMAL marker and privacy notice; Decision Pending cleared. Then 20 cards, 15 min apart, to `Stage2_Hour5_4` | stageStart, decideEndStage1, schedule |
| CG-12 | Stage 2 limit | Reach `Stage2_Hour5_4` + 15 min | Decision Pending set | decideNextStep |
| CG-13 | Never auto-advance | Stay in Stage 1 | App never moves to Stage 2 by itself | schedule |
| CG-14 | Pre-sync minute | Be at minute 29 (Stage 1) or 14 (Stage 2) | Pre-sync is flagged in that minute only | scan, decideNextStep |
| CG-15 | Other encounters ignored | Add SOS, admission or visit note, then wait | They do not change the schedule | decideNextStep |
| CG-16 | Unreadable card time | Card with a bad time | Reported, no guessing | decideNextStep |
| CG-17 | Future card time | Card timed in the future | Waits; no pre-sync | decideNextStep |

### A2. Scan, alarm and notification

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| CG-20 | New card alert | Notification "Alert! / Time to collect the History data!", `al_1` sound, replaces the previous one; a failed alert does not fail the scan | newCardAlert, runCardScan |
| CG-21 | Alert only when a card was created | No alert on a scan that creates nothing | runCardScan |
| CG-22 | Logged out | No scan, no database access, no alarms | runCardScan, cardScheduler |
| CG-23 | Logout during scan | Nothing is opened or written | runCardScan |
| CG-24 | Overlapping scans | Same time shares one result; later time gets one more scan | runCardScan |
| CG-25 | Alarm armed | Alarm 20 s before the next due card, watchdog 2 min after it | cardScheduler |
| CG-26 | Card due within 20 s | Alarm fires one second from now, never in the past | cardScheduler |
| CG-27 | Nothing coming | Alarms cancelled (no visit, or Decision Pending) | cardScheduler |
| CG-28 | Early wake-up | Waits for the due second, then scans; never waits over a minute | cardScanTask |
| CG-29 | Watchdog / boot / clock change | Scan at once | cardScanTask |
| CG-30 | Failure recovery | A failed scan or failed alarm still arms a retry; service always ends | cardScheduler, cardScanTask |
| CG-31 | One visit fails | Other visits still get their cards; failed visit retried next wake-up | scanVisitFailure |
| CG-32 | Other nurse's visits | Not touched | scan |
| CG-33 | Voided card | A voided card of the same name does not block the new one | scan |

### A3. Delivery and later stages

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| CG-40 | Delivery form open | No card created while it is open; no alarm armed | deliveryFormGate |
| CG-41 | Form cancelled or closed | Due card is created right after | deliveryFormGate |
| CG-42 | Decision Pending while form open | Not set while open; set after it closes | deliveryFormGate |
| CG-43 | Two forms, one visit | First close does not release; second does | deliveryFormGate |
| CG-44 | After delivery saved | First postpartum card created; no Stage 1/2 card ever again; no Decision Pending; first card not marked missed | afterDelivery |

### A4. Card status

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| CG-50 | Only the newest card can be filled | Older cards are read-only; opens only while Decision Pending is clear | cardStatus |
| CG-51 | Edit | Only the newest submitted card can be edited | cardStatus |
| CG-52 | Missed marker | Written once, never again if the card already has one | cardStatus |
| CG-53 | Not your visit | Provider who does not hold the visit cannot open cards | timelineModel |
| CG-54 | Timeline | Next card appears until due, then the engine creates it; during Decision Pending no upcoming card and the empty newest card shows missed | timelineModel |

---

## B. Stage 1 data capture

### B1. Form structure

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| S1-01 | Fields | 26 fields in 6 sections, in the Android order | stage1And2Fields |
| S1-02 | New card | Opens empty; Medication answers unanswered until the tab is shown | captureForm |
| S1-03 | Edit card | Loads the newest stored values | captureForm |
| S1-04 | Empty card | Saves; every field is optional | saveRules |
| S1-05 | Tab errors | Error count per tab; points to the first tab with an error | captureForm |

### B2. Save-time ranges (inclusive)

| Field | Valid | Rejected | Unit test |
|---|---|---|---|
| Baseline FHR (bpm) | 90 to 220 | 89, 221 | saveRules, resolveRanges |
| Pulse (bpm) | 30 to 250 | 29, 251 | saveRules |
| Systolic BP (mmHg) | 30 to 300 | 29, 301 | saveRules |
| Diastolic BP (mmHg) | 20 to 180 | 19, 181 | saveRules |
| Temperature (°F) | 89.6 to 109.0 | 89.5, 109.1 | saveRules |
| Contraction duration (s) | 0 to 100 | 101 | saveRules |
| Contractions per 10 min | no Save check | none | saveRules |

Also check: all errors listed in Android order; text that is not a number is reported; values are trimmed;
a diastolic error next to a bad systolic is not shown; both diastolic reasons are separated.

### B3. Rules while typing

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| S1-20 | Diastolic with no systolic | Not accepted until systolic is entered | typingRules |
| S1-21 | Diastolic above systolic | Rejected | typingRules |
| S1-22 | Systolic changed below diastolic | Diastolic is cleared; an equal value is kept | typingRules |
| S1-23 | Oxytocin strength | 1 to 10; unfinished decimal ("1.") is waited on and saved as 1 | typingRules, captureForm |
| S1-24 | Infusion rate typing | Below 5 shows a warning and is kept; above 60 is cleared | typingRules |
| S1-25 | Infusion rate on leaving the box | Below 5 is cleared | typingRules |
| S1-26 | Input box limits | Digit and decimal limits match Android | stage1And2Fields |

### B4. Alert colour (R red / G green / empty)

| Field | Red when | Unit test |
|---|---|---|
| Baseline FHR | below 110, or 160 and above | alertCode |
| Pulse | below 60, or 120 and above | alertCode |
| Systolic BP | below 80, or 140 and above | alertCode |
| Diastolic BP | 90 and above | alertCode |
| Temperature | below 95, or 99.5 and above | alertCode |
| Contractions per 10 min | 2 or fewer, or above 5 | alertCode |
| Contraction duration | below 20, or above 60 | alertCode |
| Choice fields | the options Android marks as alert (match ignores case) | alertCode |

Empty value gives no code. Thick meconium and blood-stained fluid are red (a fix over Android). A value that
is not a number is green, no crash.

### B5. Saving a new card

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| S1-40 | Filled values | One row each, in field order, with alert code, empty ones skipped, trimmed | newCardObs |
| S1-41 | Oxytocin / IV Fluids / Medicine "No" | Saved as an explicit "No", no alert code | newCardObs |
| S1-42 | Infusion "Yes" | Saved as Android JSON; empty infusion writes nothing | newCardObs |
| S1-43 | Medicines | One row per medicine in Android text format | newCardObs |
| S1-44 | Notes | Each non-empty note is its own row | newCardObs |
| S1-45 | Medication never answered | Nothing written | newCardObs |

### B6. Editing a saved card

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| S1-60 | Change a value | Same row rewritten with the new alert code | editedCardObs |
| S1-61 | Unchanged shown fields | Rewritten too, as Android | editedCardObs |
| S1-62 | Cleared number | Saved as empty | editedCardObs |
| S1-63 | Field without a row | A new row is added | editedCardObs |
| S1-64 | Infusion No to Yes, Yes to No, edited | Rows updated or voided as Android | editedCardObs |
| S1-65 | Medicine turned No | Every medicine voided, "No" saved | editedCardObs |
| S1-66 | Notes | Saved notes keep their time; new ones are added | editedCardObs |
| S1-67 | Removed medicine | Old row stays live (open point, same as Android) | editedCardObs |

### B7. Risk score

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| S1-80 | Matches Android | 2,000 generated visits agree | riskScore |
| S1-81 | BP pair | Counted once | riskScore |
| S1-82 | Cervix stuck | Adds 2 once cervix stayed at a value for its limit; stops once Stage 3 starts | riskScore |
| S1-83 | Format | Score written as Java `String.valueOf(double)` (for example `2.0`) | riskScore |

### B8. SOS

| ID | Scenario | Expected | Unit test |
|---|---|---|---|
| S1-90 | Raise SOS | Label `Stage<N>_Hour<H>_SOS<n>`, counts up inside the same stage and hour, restarts at 1 in a new hour or stage | sos |
| S1-91 | Does not move the schedule | SOS is ignored by the card timer | sos, scan |
| S1-92 | Blocked | Completed visit, nurse not holding the visit, or Decision Pending | sos |
| S1-93 | Unlimited | No cap on the number of SOS cards | sos |

### B9. End Stage 1

| ID | Outcome | Expected | Unit test |
|---|---|---|---|
| S1-100 | Dialog | Six choices in Android order with Android English labels | decideEndStage1 |
| S1-101 | Move to Stage 2 | Stage 2 first card created, Decision Pending cleared | decideEndStage1 |
| S1-102 | Referral | Visit completed 2 minutes back with the refer type, plus only the details typed | decideEndStage1 |
| S1-103 | Other referral outcomes | Only the refer type is stored | decideEndStage1 |
| S1-104 | Mother death | A reason is required; the YES flag then the reason are stored | decideEndStage1, EndStageDialogs |
| S1-105 | Outcome shown | A plain outcome shows "Mother Outcome"; with a reason or comment it shows "Outcome" and View more | timelineModel |

---

## C. Device-only checks (not covered by unit tests)

| ID | Scenario | Why |
|---|---|---|
| D-01 | Cards still arrive with the app in the background, screen off, and the app killed | Real alarm behaviour (Doze) |
| D-02 | Card delay against the Android app on the same tablet | Timing under real conditions |
| D-03 | Notification sound and channel | Needs a real device |
| D-04 | Phone restart or clock change during a visit | Boot and clock wake-ups |
| D-05 | Phone and 8.7" / 11" tablet layouts of the card form | Layout |
| D-06 | Calendar display (BS / AD) of card times | Display rule per client |
