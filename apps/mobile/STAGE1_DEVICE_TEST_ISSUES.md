# Stage 1 device test: issues found

Device run on the Samsung SM-X135 tablet (Android 16, portrait), default client, debug build from the working tree
of `dev_kaveri_ezazi_sprint53` (with its uncommitted changes), dev seed on. Live test visit started 29 Nov 2026
23:47 IST; first card `Stage1_Hour1_1` at 23:48:42 IST. Sheet checked: "LCG-eZazi-Frequency of Data Entry"
(tabs LCG Guidelines, WHO-LCG, eZazi).

Issues are listed in the order found. Each has: what happened, steps, expected, and evidence. Nothing here has been
fixed; this file only records them.

---

## Open issues

### 1. After a cold start with an expired token the app shows Setup instead of Login — Medium — ✅ FIXED 30 Nov

**Fix:** `navigation/RootNavigator.tsx` registers Login before Setup when the status is `needsLogin`, so the screen
the stack falls back to is the right one. The same bug also sent a user to Setup after **logout**; fixed by the same
change. Tests added (`RootNavigator.test.tsx`: Splash → Login, Splash → Setup, logout → Login); the two new Login
tests fail on the old code. **Checked on the device:** cold start at 10:35, about 10 h after the last sign-in →
"Welcome Back!" Login screen, not Setup.

**Why the token expires so soon:** the server issues a 15-minute access token (`expiresIn` 900 s in the login
response). At start-up `auth.store.ts` `bootstrap()` checks only the access token's expiry, offline, and by design
does not try the refresh token (comment in the code: keeps start-up fast and predictable without network). So any
cold start more than 15 minutes after sign-in asks for the password again. **Open decision:** keep this, or treat a
stored refresh token as a live session (open Home and let the API client refresh on the first call), as the Android
app keeps the nurse signed in across restarts.


**Cause found (30 Nov 00:53) — supersedes the first analysis below:**

- The stored session is **not** lost: on the device, `shared_prefs/SecureStore.xml` still holds all four keys
  (access token, refresh token, user uuid, creator uuid), last written at sign-in and never cleared; every keystore
  read on start succeeds; no "Token refresh failed" was logged.
- The access token is short-lived: a restart 8 minutes after sign-in opened Home; restarts 23 and 38 minutes after
  sign-in did not. With an expired token, `auth.store.ts` `bootstrap()` correctly sets `needsLogin` (it does not
  refresh at start, by design).
- `navigation/RootNavigator.tsx` mounts the stack first with `status = 'unknown'` (Splash only).
  `initialRouteName={… 'Setup' : 'Login'}` is read **only on that first mount**. When the status then changes to
  `needsLogin`, Splash is removed and React Navigation falls back to the **first registered** auth screen, which is
  `Setup`. So a returning nurse never gets the Login screen from a cold start; she gets first-time Setup
  (location + username + password).
- Pattern seen: in-process JS reload (8 min) → Home; every cold start after ~20 min → Setup.
- **Also worth deciding:** with tokens this short, any cold start during a labour (phone restart, app killed)
  needs a fresh sign-in; the card engine keeps running in the background meanwhile (cards were created on time).

**First analysis (kept for the record, not the cause):**

- **What happened:** after the app was closed (activity destroyed) and opened again, it showed the **Setup** screen
  (location / username / password), not Home or Login. A cold start (force-stop, then open) did the same. The
  database and both test visits were untouched, so this was not a logout.
- **When:** sign-in about 23:46 IST, app reopened at 00:08 IST (about 22 minutes later).
- **Expected:** with a valid session, open on Home; with an expired access token, open on **Login** (the code sends a
  device with a stored refresh token or user uuid to Login, and only a device with nothing stored to Setup).
- **Likely cause (not yet proven):** `core/api/client.ts` `refreshAccessToken()` calls `secureStorage.clear()` on
  *any* refresh failure, including a plain network error. If the access token expired and one refresh attempt failed,
  every stored key (access token, refresh token, user uuid, creator uuid) is wiped while the app keeps running as
  signed in. The next start then finds nothing and shows Setup. The JS log from that moment was not kept; a log
  capture is now running to confirm this.
- **Impact:** a nurse who leaves the app (Back, swipe away, reboot) during a labour must set up again; while the
  storage is empty, anything that reads the writer identity can fail quietly.
- **Narrowed down:** a restart 8 minutes after sign-in kept the session (opened on Home). The loss happened on a
  restart about 22 minutes after sign-in, which fits an access-token expiry followed by a failed refresh. Being
  rechecked with a restart more than 25 minutes after sign-in, with the JS log captured.

### 2. Save / Next button loses its label after a blocked Save — Medium — ✅ FIXED 30 Nov

**Cause found:** the blank bar was the button's own background (`colors.primary`); both of its children, the
gradient and the label, were present in the view tree with the right bounds but not drawn. Save makes the button
disabled for a moment (`saving`), which sets `borderWidth: 0`; enabling it again took the border width back to "no
value", and Android then clipped every child of the `overflow: hidden` button away. **Fix:** `core/ui/AppButton.tsx`
gives the filled variants (`primary`, `destructive`) an explicit `borderWidth: 0`, so the value never goes back to
unset. Test added. **Checked on the device:** blocked Save twice on `Hour11_2`, then tab changes — gradient and label
stay ("Next" / "Save").


- **What happened:** on a capture card, tapping **Save** with errors blocks the save (correct) and shows the error
  counts on the tabs (correct). From then on the big bottom button is drawn as a flat dark bar with **no text and no
  gradient**. The accessibility tree still says "Next" / "Save", and tapping it still works.
- **Steps:** open a card → enter Baseline FHR 80 (or any save error) → go to the last tab → Save → look at the
  bottom button on any tab.
- **Expected:** the gradient button with its label ("Next", "Save", "Update").
- **Evidence:** pixel check of the button area returned a single colour (46, 30, 145) — no label pixels at all.
- **Where to look:** `core/ui/AppButton.tsx` — the gradient `Svg` (absolute fill) seems to be drawn above the label
  after the re-render, and its gradient `url(#id)` no longer resolves (flat fill instead of gradient).

### 3. Supervisor / Doctor field stays hidden behind the keyboard — Low — ✅ FIXED 30 Nov

**Cause:** the app draws edge-to-edge (Android 16), so the window no longer resizes for the keyboard
(`adjustResize` has no effect) and the capture screen had nothing else to make room. **Fix:** new
`core/ui/KeyboardSafeView.tsx` (keyboard-avoiding body that measures its own window position, so no screen has to
know the app bar height), used as the capture screen's root. **Checked on the device:** with the keyboard open the
tabs shrink, the bottom bar (Back / Video Call / Chat / Rx / Save) sits above the keyboard, and tapping Supervisor
scrolls it into view with the typed text visible. **Small leftover:** with the keyboard open the bar keeps its
system-bar padding, leaving an empty band about 90 px tall above the keyboard. **Not changed:** Setup / Login
(`FormScreenLayout`) and the End Stage dialogs have the same edge-to-edge cause; not touched in this round.


- **What happened:** on the Shared decision tab (tablet, portrait), tapping **Supervisor / Doctor** opens the keyboard
  but the form does not scroll, so the field being typed into is hidden behind the keyboard.
- **Expected:** the focused field scrolls into view above the keyboard (as Assessment and Plan do).
- **Seen again (Hour9_1, 07:53):** with the Shared decision tab scrolled so that Plan sat just above the keyboard
  line, tapping Plan "Enter here" while the Assessment input still had the keyboard open landed on the keyboard;
  the text went into the Assessment input instead. A nurse would see it, but the form should keep the field being
  tapped clear of the keyboard.

### 4. Capture form jumped back to the first tab while adding notes — Low (seen once)

- **What happened:** on the Shared decision tab of `Stage1_Hour1_1`, after adding an Assessment note and starting a
  Plan note, the tab pager slid back to **Supportive care** by itself. All entered values were kept.
- **Steps (as done):** keyboard closed → tap Assessment "Enter here" → type → "+ Add" → tap Plan "Enter here" →
  type → "+ Add".
- **Reproduced:** not yet; the same steps later worked normally. Kept here so it is watched for.

### 5. ~~System Back from the End Stage 1 "Refer Section" dialog closed the whole app~~ — not an app bug (debug build only)

- **What happened:** End First Stage → "Refer to other Hospital" → Yes → "Refer Section" dialog. After typing in
  Hospital and Doctor name, one system **Back** press sent the app to the launcher.
- **Cause found (reproduced 30 Nov 00:22):** the screen just before the Back showed "Loading from localhost:8081…":
  the app was **reloading its JS bundle**. In a debug build, pressing "R" twice outside a text field reloads the app.
  The typed "Dr Rao" landed outside the Doctor field (the dialog had moved with the keyboard), the R…R reloaded the
  app, and Back during the reload left it. A release build has no such shortcut.
- **Checked:** with the keyboard open, Back closes the keyboard and the dialog stays; a second Back closes the dialog
  and returns to the Timeline. Correct.
- **Side note:** after the first incident the app came back on Setup (issue 1); after the second (8 minutes after
  sign-in) it came back on Home. See issue 1.

### 6. First number typed after a tab change went nowhere — Medium — ✅ FIXED 30 Nov (caused by the issue 3 fix)

- **What happened (Hour13_1, 11:50):** after moving to a tab (tab tap or Next) with the keyboard closed, the first
  box tapped (Baseline FHR, Pulse, Contractions) did not take focus: no purple border, a letter keyboard instead of
  the number pad, and the digits typed were lost. The second box on the same tab worked. A nurse would see the
  empty box, but could easily miss it; FHR was saved empty on this card because of it (every field is optional on
  save, as on Android).
- **Reproduced:** 2 of 2 times (Medication → Labour progress → tap Contractions → type 3 → box stays empty).
  With keyboard avoidance switched off it did not happen (2 of 2), so the issue 3 fix exposed it.
- **Cause:** the tabs are a native pager (`react-native-pager-view`, ViewPager2) that keeps only the visible page
  attached by default. Opening the keyboard now shrinks the pager (issue 3 fix); the pager re-lays out and detaches
  and re-attaches the page it just switched to, and Android clears focus from the box being tapped.
- **Fix:** `core/ui/TabPager.tsx` keeps every page attached (`offscreenPageLimit` = number of tabs); a unit test
  guards the prop. **Checked on the device:** 3 of 3 tries after a tab change keep focus and the value; also a far
  jump (Supportive care → Woman → Pulse) and the Supervisor text box after Medication → Shared decision.
- **Possibly linked to issue 4** (pager jumping back to the first tab): same pager page handling, not proven.

---

## For review (not a bug in the app's terms)

### A. Sheet (eZazi tab) vs app: which cards show the examination fields in Stage 1

| Field group | eZazi tab (sheet) | App (= Android) | LCG Guidelines tab (sheet) |
|---|---|---|---|
| Companion, Pain relief, Oral fluid, Posture | every hour card (:00) | every hour card | Hourly |
| Baseline FHR, FHR deceleration, Contractions / 10 min, Duration | every card (30 min) | every card | Every 30 minutes |
| Amniotic fluid, Fetal position, Caput, Moulding, Pulse, Systolic BP, Diastolic BP, Temperature, Urine protein, Urine acetone, Cervix, Descent | **every hour card** | **only the 4-hourly exam cards: Hour 1, 5, 9, 13 (first card of the hour)** | Every 4 hours |

The app follows Android and the sheet's own LCG Guidelines tab. The recorded decision of 29 Oct 2026 in
`LABOUR_OPEN_POINTS.md` is "where Dr. Venkat's frequency sheet and Android disagree, follow Android", so the app is
consistent with the plan; only the eZazi tab differs. To decide: is the eZazi tab the new rule (hourly exam fields),
or does the 29 Oct decision stand?

---

## Checked and working

Filled in as the run goes.

- **Card 1 creation:** starting the visit wrote `Stage1_Hour1_1` with `ENCOUNTER_TYPE = NORMAL`, time in UTC; the
  timeline showed "Due now" and the next card 30 minutes later.
- **Hour1_1 layout (exam card):** all 20 clinical fields + Oxytocin, Medicine, IV fluids + Assessment, Plan,
  Supervisor — six tabs. Option lists match Android (amniotic fluid 6, fetal position 3, caput 4, moulding 4, urine
  protein 6, urine acetone 6, cervix 10–5, descent 5–0).
- **Typing rules:** FHR / pulse / BP limited to 3 digits; contractions to 1 digit; temperature to one decimal
  (100.45 → 100.4); Diastolic before Systolic cleared with "Enter Systolic BP before Diastolic BP"; Diastolic ≥
  Systolic cleared with "Diastolic BP must be less than Systolic BP"; Oxytocin strength 15 cleared ("1 to 10");
  infusion rate 3 warned while typing and cleared on leaving the field; out-of-range pulse and duration shown while
  typing; Supervisor name capitalised.
- **Save rules:** Save blocked with error counts per tab (Baby 1, Woman 1, Labour progress 1, Medication 2) for FHR 80,
  pulse 300, duration 120, Oxytocin incomplete, Medicine "Yes" with no medicine; messages match Android; each error
  cleared as soon as it was fixed.
- **Medicine form:** picking a catalogue medicine fills Form, Strength, Dose unit and Route; row added as
  "Paracetamol · 500 mg · 1 Tab · Oral".
- **Alert summary:** shows exactly the alert values in red; non-alert values left out.
- **Insert (first save):** 27 rows, values byte-identical to Android option codes, R/G codes correct for every
  threshold, Oxytocin stored as JSON, medicine as Android's pipe text, notes as separate rows.
- **Visit risk:** 11.0 after the first save (12 red values, systolic + diastolic counted once) — correct.
- **Update (edit pencil):** form reopened with the saved values; changed FHR 140, pulse 80, posture Mobile and added
  a second assessment note → rows rewritten in place, one new note row, nothing duplicated or voided (28 rows);
  risk recomputed to 8.0.
- **SOS:** confirmation dialog; `LCG_SOS` encounter with `SOS_STAGE_HOUR = Stage1_Hour1_SOS1`, then `…_SOS2` for a
  second SOS in the same hour; SOS card shows all 26 fields; saved values with correct R/G; edit pencil moves to the
  newest card only.
- **Hourly non-exam layout (seeded `Stage1_Hour3_1`):** Supportive care 4 fields, Baby (FHR, deceleration), Labour
  progress (contractions, duration), Medication, Shared decision; no Woman tab — matches Android.
- **Card engine timing (foreground):** `Hour1_2` and `Hour2_1` created exactly 30 and 60 minutes after card 1
  (to the second), each with the `NORMAL` marker.
- **Half-hour card layout (`Hour1_2`):** Baby (FHR, deceleration), Labour progress (contractions, duration),
  Medication, Shared decision — matches the sheet and Android.
- **Hourly card layout (`Hour2_1`):** adds Supportive care (4 fields); no exam fields (Android rule, see A).
- **Steppers:** the first + fills the lowest valid non-alert value (FHR 110, contractions 3, duration 20,
  infusion rate 5) and steps by 1 (rate by 5).
- **Alert boundaries:** FHR 165 R, contractions 2 R (≤ 2), duration 15 R (< 20), deceleration Early G.
- **IV fluids:** four types; "Other" text limited to 20 characters; rate 70 cleared with "5 to 60"; stored as
  Android's JSON with `type: "Other"` and `otherType`.
- **Missed card:** an empty card gets `MISSED_ENCOUNTER = "-"` when the next card is created; the Timeline shows
  "Missed – You have missed the collection of observations" with no way to open it.
- **Partial card:** saving with one field filled writes only that field (plus the marker).
- **Exam card `Hour9_1` (07:48, card 17 of 30):** full layout again; filled with 12 red risk values (companion No, posture
  Supine, deceleration Late, fluid B, position P, caput +++, moulding +++, pulse 120, BP 140/95, temp 99.5, protein
  P2+, acetone A2+) → alert summary listed exactly those; 27 rows with the right R/G; visit risk **12.0** (BP once,
  cervix 10 cm has no stall limit) — correct. Note rows keep the time "+ Add" was tapped (form-only until Save).
- **Risk uses the latest value per field:** `Hour10_1` (hourly layout, no exam fields) saved with companion Yes,
  posture Mobile, deceleration No → three earlier reds replaced → risk 12.0 → **9.0**; no alert summary shown for a
  card without reds — correct.
- **Missed markers over a long gap:** `Hour5_2` → `Hour8_2` (8 cards) each got `MISSED_ENCOUNTER` in the scan that
  created the next card; every card was created on time (within 20 s of its slot; the scan interval).
- **Video Call / Chat on the Timeline:** tap only logs (not built yet) — not tested further.
- **Leaving a card:** always asks, with Continue / Save & Exit (ADR-0007, as decided).
- **End Stage 1 dialog:** six outcomes in Android order; Yes with nothing chosen → "Please select item" and stays
  open; Mother Death with empty reason → "Please enter reason"; Refer to other Hospital → confirmation → "Refer
  Section" with three optional fields.
- **Exam card `Hour13_1` (last exam card of Stage 1):** full layout; all-normal save → 23 rows `G`, risk 0.0; edit
  (one field added, one changed) → inserted + rewritten in place, risk 2.0.
- **Decision Pending (15-hour run):** set by the scan at **14:48:42**, exactly 30 min after `Hour15_2` (the last
  Stage 1 card): `DECISION_PENDING` `false → true`, `Hour15_2` marked missed in the same scan, no `Hour16` card,
  `nextDueAt: null`. Timeline: no Upcoming card, SOS disabled (greyed, `enabled=false` for screen readers, a tap does
  nothing), End First Stage still offered. An older completed card opens **read-only** (options disabled, values
  kept, final button disabled), as in `cardStatus` / Android.
  Not checkable yet: Android's "Decision Pending" tag on the patient list (`colors.decisionPending` exists, but the
  app has no patient list yet).
- **End Stage 1 → Move to Stage 2 (live visit, during Decision Pending):** second confirmation "Are you sure you want
  to End Stage 1?"; Yes → `Stage2_Hour1_1` created at the moment of confirming (marker `NORMAL`),
  `DECISION_PENDING` back to `false` (marked for sync), visit not ended; Timeline switches to Stage 2: "STAGE 2"
  section, card Due now, next card Upcoming in **15 min**, SOS enabled again, button "End Second Stage".

---

## Test log

| Time (IST) | Step | Result |
|---|---|---|
| 29 Nov 23:47 | Live visit started | `Stage1_Hour1_1` created |
| 23:59 | Hour1_1 saved (after save-rule tests) | 27 rows OK |
| 30 Nov 00:00 | Hour1_1 updated | 28 rows OK, risk 8.0 |
| 00:01 / 00:03 | SOS1, SOS2 | OK |
| 00:08 | Back from Refer dialog | app closed (issue 5), session lost (issue 1) |
| 00:14 | Signed in again; live visit reopened | data intact |
| 00:18:42 | `Stage1_Hour1_2` created by the engine | on the second; layout = half-hour card (FHR, deceleration, contractions, duration, medication, shared decision) |
| 00:20 | Hour1_2 saved; steppers checked (FHR 110, contractions 3, duration 20, infusion rate 5) | OK; risk 5.0 |
| 00:22 | Issue 5 retried | debug reload, not an app bug |
| 00:48:42 | `Stage1_Hour2_1` created | on the second; layout = hourly card, no exam fields (Android rule) |
| 00:51 | Hour2_1 saved with boundary alerts (FHR 165, contractions 2, duration 15) + IV fluid "Other" | all R codes right; IV JSON with `otherType`; other-fluid text cut at 20; rate 70 cleared; risk 7.0 |
| 00:52 | Cold start 38 min after sign-in | Setup screen (issue 1, cause found) |
| 00:54 | Signed in again; live visit reopened | data intact |
| 01:18:42 | `Stage1_Hour2_2` created; left empty on purpose | — |
| 01:48:42 | `Stage1_Hour3_1` created | Hour2_2 got `MISSED_ENCOUNTER` in the same scan; shown "Missed", no open button |
| 01:50 | Hour3_1 saved with FHR only (partial card) | 1 row + marker; no medication rows (tab not opened) |
| 01:51 | SOS in hour 3 | label `Stage1_Hour3_SOS1` (numbering restarts per hour); saved |
| 02:18 → 03:18 | `Hour3_2`, `Hour4_1`, `Hour4_2` created on time (SOS as latest entry did not shift the schedule), all left empty | each marked missed when the next card came |
| 03:48:42 | `Stage1_Hour5_1` (exam card) created | full layout again: all 20 clinical fields, six tabs |
| 03:53 | Hour5_1 saved, all values normal, cervix 9 | 23 rows all G; risk 2.0 = cervix stalled at 9 cm for > 2 h (9 cm first recorded in SOS1 at 00:03) — correct |
| 04:18 → 07:18 | `Hour5_2` … `Hour8_2` created on time, all left empty | each marked missed when the next card came |
| 07:48:42 | `Stage1_Hour9_1` (exam card) created | full layout, six tabs |
| 07:54 | Hour9_1 saved with 12 red risk values, cervix 10 | 27 rows, R/G right; risk 12.0 — correct |
| 08:18:42 | `Hour9_2` created, left empty | marked missed at 08:48:42 |
| 08:48:42 | `Stage1_Hour10_1` created | hourly layout (no Woman tab) |
| 08:50 | Hour10_1 saved: companion Y, posture MO, deceleration N | 6 rows + marker; risk 9.0 — correct |
| 09:18 → 10:18 | `Hour10_2`, `Hour11_1`, `Hour11_2` created on time | Hour10_2, Hour11_1 marked missed |
| 10:30 | Fixes for issues 1–3 made in the code | Metro had been started with `CI=1` (no file watching): restarted in watch mode |
| 10:35 | Cold start, last sign-in ~10 h earlier | **Login** screen (issue 1 fixed); signed in again, live visit reopened |
| 10:38 | Hot reload after an edit → red-box in `SvgViewManager.setPointerEvents` | dev-only artefact of removing a prop during hot reload; cold start fixed it |
| 10:39 | Blocked Save twice on `Hour11_2` | button keeps gradient + label (issue 2 fixed) |
| 10:40 | Supervisor typed with keyboard open | field scrolled into view (issue 3 fixed) |
| 10:41 | Hour11_2 saved: FHR 140, deceleration Late, supervisor | 3 rows + marker; risk 10.0 — correct |
| 10:48 → 11:18 | `Hour12_1`, `Hour12_2` created on time, left empty | Hour12_1 marked missed |
| 11:48:42 | `Stage1_Hour13_1` (exam card) created | full layout, six tabs, same fields as Hour5_1 / Hour9_1 |
| 11:50 | First box after a tab change lost its digits | issue 6 — reproduced, fixed, re-checked on the device |
| 11:58 | Hour13_1 saved with every value normal (FHR empty because of issue 6) | 23 rows + marker, all `G`; risk 10.0 → **0.0** — correct (latest value per field; cervix 10 has no stall limit) |
| 12:00 | Hour13_1 edited: FHR 165 added, pulse 80 → 125 | FHR inserted, pulse rewritten in place (Android), nothing voided or duplicated; both `R`; risk **2.0** — correct |
| 12:18:42 | `Stage1_Hour13_2` created on time | left empty |
| 12:28 → 12:35 | Test rig: the computer lost its adb link to the tablet (USB still attached) | not the app: app stayed in the foreground, screen awake; `adb reconnect` restored it, logging resumed |
| 12:48 → 14:18 | `Hour14_1` … `Hour15_2` created on time, left empty | each marked missed when the next card (or Decision Pending) came |
| 14:42 | Test rig: one more adb link drop | capture loop re-attached by itself |
| 14:48:42 | Scan sets Decision Pending (15 h after card 1 + 30 min) | `DECISION_PENDING = true`, Hour15_2 missed, no new card — correct |
| 14:48 | A dev-only "Open debugger to view warnings" toast appeared | text only visible in the debugger; Metro lost the app's log stream at the 12:28 adb drop, so the warning text was not captured. Dev build only; watch for it on the next run |
| 14:49 | SOS tapped during Decision Pending | disabled, no dialog — correct |
| 14:50 | `Hour13_1` opened via Show | read-only — correct |
| 14:51 | End First Stage → Move to Stage 2 → Yes → Yes | `Stage2_Hour1_1` created, Decision Pending cleared, Timeline on Stage 2 — correct. **Stage 1 run complete.** |
