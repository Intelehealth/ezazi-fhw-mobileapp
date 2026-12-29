# UI conventions

**Guidance for building or changing a screen, dialog or message in `apps/mobile`.** Recommended, not mandatory:
no lint rule or check enforces anything in this doc (2026-12-01). Use what helps; screens built before it stay as they
are until someone chooses to bring them in line.

The aim is one look for the whole app: every screen takes its colours and sizes from the theme, and shows feedback
(dialogs, banners, field errors, toasts) in the same few patterns. Where a screen needs something not covered here,
adding the pattern here helps the next person.

Each rule says where it comes from: **Figma**, **Android**, or **(app decision)** where neither sets it.

Companion docs: `MOBILE_STACK.md` §3.1 (app bar and screen shells) · `src/core/config/theme.ts` (tokens) ·
`src/core/ui/` (shared components).

---

## 1. Sources of truth

| Question | Decided by |
|---|---|
| How it looks: colours, sizes, layout, dialog and banner design, navigation | Figma **Backend-Developer-file** (`9uQFDm12GDMlqshK1PzaJS`, page `0:1`) |
| What it says and does: fields, options and their order, texts, flows | The Android app (`whitelabel-master`), unless a recorded decision says otherwise |
| The exact values in code | `src/core/config/theme.ts` |

Figma sections: Style guide & Components `1:441` · Sign Up `1:478` · Forgot password `1:1561` · Observation flow
`1:2226` · Stage 3 & 4 `1:8054` · View LCG & Postpartum `1:15997` · Add patient `1:21100`.

- Figma has **only portrait tablet frames, 800 × 1280**. Phone layouts have no frame; they are derived from the tablet
  frame (app decision).
- Values inside Figma frames (names, numbers) are samples, not data.
- Figma defines almost no variables; the tokens live in `theme.ts`.
- Older code comments cite frame ids of the previous design file (`251:…`, `2-109`, `2-144`); the same screens exist in
  this file under new ids.
- Recorded exceptions: the End Stage 1 and 2 dialogs follow Figma's "Complete Stage" design, not Android's; toasts stay
  Android's system toast (2026-11-24, `LABOUR_OPEN_POINTS.md` Settled).

## 2. Tokens

**Every colour, size, radius and font size comes from the theme**, on the phone as on tablets: `colors`, `dimens`,
`spacing`, `radii`, `fontSizes` (through `fs()`), `typography`. A hex value or a bare number in a style is a value that
drifts from every other screen. A missing value is added to `theme.ts` with the Figma name it comes from, then used.

**Draw text with `core/ui/Text`**, which sets Lato (React Native's own `Text` shows the system font). The app loads Lato 400, 700 and 900: weight 900 renders as Lato
Black, any weight from 500 to 800 renders as 700 (Bold), lower renders as 400. DM Sans 400 and 500 are loaded too, used through
an explicit `fontFamily` (`DMSans_400Regular`, `DMSans_500Medium`), which `Text` keeps. *(Until 2026-12-24 this said Lato had only
400 and 700.)*

**The main call to action is the gradient button** (`ctaGradientStart` → `ctaGradientEnd`, left to right): Next / Save,
Record Now, End Stage, a dialog's primary button. Its colours come **from the client** (`theme.ctaGradient` in
`src/core/config/clients/<id>.ts`); a client without one gets a flat `primary` button. Use these two
tokens rather than a screen's own gradient colours or `primary` as a stop, so the button follows the client
(2026-12-01).

## 3. Devices, orientation and sizes

| Device | Role | Notes |
|---|---|---|
| Phone (xhdpi) | Supported | About 360 × 640 dp. No Figma frame; derived layout |
| Samsung 8.7" tablet | Supported; the real test device (SM-X135) | About 600 dp wide: exactly on the tablet breakpoint. Samsung's "Screen zoom" can push it below 600 dp and into the phone layout, so check it at the default and at one zoom step up |
| Samsung Galaxy Tab A11, 11" | Supported | Confirm its size on the device (`adb shell wm size`, `wm density`) before relying on numbers |

- **Portrait is the design** (2026-11-24): every screen is built and checked in portrait. The app is not forced into
  portrait on tablets: Android 16 ignores the app's portrait setting on screens 600 dp and wider, so a tablet may
  rotate, and a screen must stay usable if it does. Phones stay portrait.
- A device is a tablet from **600 dp** wide (app decision).
- **Phone sizes come from theme tokens** (2026-11-24). Tablet sizes go through `useResponsive()`: `fs(key)` for font
  sizes, `scale(n)` for a tablet size, `fromFigma(n)` for a number read off the 800-wide Figma frame, `cornerRadius` for
  corners. A phone size is never a number written in place.

## 4. Choosing the feedback

| Situation | Pattern | Source | Component |
|---|---|---|---|
| Confirm an action, or leaving a screen with unsaved input | Confirm dialog (§5) | Figma | `ConfirmDialog` |
| Something the person must allow before going on (permissions, Alarms & reminders) | Gate: a confirm dialog with no ✕ | App decision (Figma has no gate) | `ConfirmDialog` with `hideClose`, or with no `onCancel` and no `onClose` (the ✕ shows whenever `onClose` is given, and `onClose` defaults to `onCancel`) |
| A completed action that needs acknowledging (password updated) | Success dialog (§5, success tone) | Figma | `ConfirmDialog` with `tone="success"` |
| A save failed and the input must be kept | Confirm dialog ("Not saved"); the screen stays open | App decision | `ConfirmDialog` |
| Choosing one outcome from several (End Stage) | Choice sheet (§6) | Figma | — |
| A sign-in request failed (credentials, network, server) | Error banner above the main button (§7) | Figma | `ApiErrorBanner` |
| One field is missing, wrong or out of range | Field error (§8) | Figma | `AppTextField`, the capture form fields |
| A short note after a successful action ("Login successful") | Android toast (§9) | Android | `showToast` (`core/utils/toast.ts`) |
| A step to wait out that Figma draws as a dialog, with a badge, title, message and progress bar (End Shift's "Transferring Patients", Reset app's "Syncing Your Data") | Confirm dialog with no buttons (§5); no ✕ and Back does nothing unless the caller passes `onClose`. Reset app passes it: its ✕ only hides the dialog, and the sync goes on (2026-12-29) | Figma (`172:4750`, `172:4722`) | `ConfirmDialog` without `confirmLabel` / `onConfirm`, with `ProgressBar` |
| Waiting for a request | Full-screen progress | App decision (Figma has only the splash "Loading") | `ApiProgressOverlay` |
| Picking from a longer list | Dropdown card under the field (§6) | Figma | `PickerField` (today a bottom sheet; see §14) |

Errors that need an action are never only a toast: a toast disappears before it can be read twice.

## 5. Confirm dialog

Figma "Modal": 26 dialogs share one anatomy (for example `1:7100`, `1:7140`, `1:2194`, `1:24008`).

1. **Tone badge** at the top left: a 48-unit circle with its icon and the faint rings behind it.
   - **Warning** (orange): the default, used by most confirms, including leaving and discarding.
   - **Danger** (red): SOS in Figma. Any other use is an app decision.
   - **Success** (green): an action completed.
   - **Info** (purple `refresh` icon on a lavender badge, #F0ECFF / #3721C2): the End Shift handover and transfer (Figma `172:4650`, `172:4750`; added 2026-12-25, Home Screen U13), and Reset app's question and sync (`172:4610`, `172:4722`; 2026-12-29).
   - **Error** (red alert circle on the danger badge): Reset app's Sync Failed (Figma `172:4876`; added 2026-12-29).
2. **✕** at the top right, on every Figma dialog. It does what the cancel button does; so does the device Back button.
   A gate has no ✕ (app decision).
3. **Title**: a question for a confirm ("Close patient registration?"), the result for a success ("Successful").
4. **Message**: one or two sentences on what happens next.
5. **Note** (optional; SOS, and Reset app's Reset App?, Syncing Your Data and Sync Failed, 2026-12-29): a lavender box with an info icon, for one line the person must not miss.
6. **Buttons**, 80 units tall on the Figma frame: secondary on the left (cancel or stay), primary on the right (do it).
   An acknowledgement has one full-width primary button. A success dialog that shows a summary card stacks two
   full-width buttons (`1:8490`).

`ConfirmDialog` draws this in all five tones. Content such as a list goes in its `children`, under the message; a
gate sets `hideClose`; a step the person waits out (End Shift's "Transferring Patients", with its progress bar)
leaves out `confirmLabel` and `onConfirm` and gets no buttons, and with no `onClose` no ✕ and a Back button that does
nothing (2026-12-25, U13); `confirmDisabled` draws Confirm greyed out and ignores a tap on it (End Shift's Confirm
Handover until the handover is built, 2026-12-28); a short button label ("OK") can carry a fuller screen-reader name. Dialogs Figma does not
draw (low battery, permissions) use it too, in the warning tone, so every dialog in the app looks the same. A new
dialog is best built on `ConfirmDialog` rather than a new `Modal`.

## 6. Other dialog types

| Type | Figma | Anatomy |
|---|---|---|
| Choice sheet | "Complete Stage 2" (`1:11811`), End First Stage frames (`1:13619`, `1:13856`) | A full-width sheet anchored to the bottom of the screen; ✕ at the top right; title and message; a highlighted card for the option that continues the visit; a section label ("OTHER OUTCOMES - THESE END THE VISIT"); outcome cards in a grid, the clinical-risk outcome in a red outline; an optional comment box; a notice card when an outcome that ends the visit is chosen ("Saved observations will be retained."); Cancel / Yes |
| Form sheet | Monitor Mother / Monitor Baby (`1:10410`, `1:10473`, in sheet `1:10398`) | A full-width sheet anchored to the bottom; ✕; form sections as on a screen; Cancel / Yes where the form is submitted |
| Menu | Reset app / Logout / End Shift (`1:23792`) | A card dropped down under the app bar, aligned right; rows of icon, title, one-line description, chevron; the ending row in the danger colours; no ✕. Built as `MenuCard` and `MenuRow` in `core/ui` (2026-12-24); it closes on a tap outside and on Back |
| Dropdown card | Location (`1:479`), AMNIOTIC FLUID (`1:7344`), Route (`1:7693`) | A card under the field with one row per option, rows divided by lines, no title |

Every dialog and sheet closes on the device Back button the same way its ✕ or Cancel does (app decision).

## 7. Error banner

Figma: sign-in only ("Username or password is incorrect" `1:1225`, "Something went wrong" `1:1339`). A pale red card
above the screen's main button: a red circular icon, a red title, a grey message under it. One banner at a time; it
clears when the person tries again, and a new error replaces it (app decision). Title and message come from `en.json`.

## 8. Field errors

Figma "Sign up all error fields" (`1:1453`), "Forgot Password error screen" (`1:1735`), "Incorrect OTP" (`1:1965`). The
field's border turns red and the message sits under the field in red, left-aligned. Sign-in and forgot-password forms
show them on submit; the capture form shows range errors while typing (app decision). Messages come from `en.json`, and
for clinical fields from the package's rules.

## 9. Toasts

Android's system toast, short duration, preferably through `showToast()` rather than `ToastAndroid` directly. Figma has no toast
design. A toast is only for a note the person can safely miss, and never carries clinical information.

## 10. Other components in Figma

| Component | Figma | Use |
|---|---|---|
| Tabs with swipe | Capture tabs (spec note `1:8052`) | Tap or swipe between tabs; no wrap at either end (`TabPager`) |
| Segmented choice | Button Selection (`1:7779`) | One choice from a few options (`SegmentedChoice`) |
| Stepper | Baseline FHR, Pulse | A number with − and + (`StepperInput`) |
| Status chip | DUE NOW (`1:476`), OBSERVATION DUE, ALERT | A short state label on a card |
| Step indicator | Add patient ("Step 1 of 2") | Progress through a multi-step form |
| Bottom navigation | Add patient (`1:21202`), Home (`1:23472`) | Top-level sections (`BottomBar` in `core/ui`; an item with no handler is greyed out and cannot be tapped, except the item for the screen you are on, which stays drawn active and does nothing; a screen leaves `useBottomBarSpace()` at the bottom of its scroll content) |
| Success header | "Patient Registered Successfully" (`1:22983`) | An in-screen confirmation with ✕ |
| Inline panel | End First Stage on the Timeline (`1:8661`) | An action panel inside a screen, one button |
| Values legend | "Values in red meet the existing postpartum alert…" | Explains red values on a report |
| Search field | Patient lists | Search with a magnifier icon |

## 11. Buttons and touch

`AppButton` variants: `primary` (the gradient call to action), `secondary` (white with a grey stroke, the dialog's
cancel), `outline`, `destructive`; size `compact` for buttons inside cards (Record Now). A button whose action is not yet
possible is disabled, not hidden.

**Every touch target is at least 48 dp** (Android guidance), through `minHeight` or `hitSlop` where the drawn control is
smaller.

**Two Android traps when a control overlaps another view** (found building the bottom bar, 2026-12-24):
- A tap on the part of a view (or of its `hitSlop`) that lies outside its parent's box is lost only if an ancestor clips:
  `overflow: 'hidden'` or `'scroll'` (for example a card with rounded corners that clips its content). With the default
  `overflow: 'visible'`, React Native 0.86 on Android still delivers it. A control that sticks out (the bottom bar's
  raised (+)) is safest in a parent that covers it, with `pointerEvents="box-none"` so the see-through part lets taps
  through. *(Corrected 2026-12-24 by the module audit's fix round, checked against the installed React Native source:
  until then this said such a tap is never delivered.)*
- Android draws siblings by `elevation` first, not by their order in the code. A view that must show over an elevated
  sibling needs a higher `elevation`; on a wrapper with no background it casts no shadow.

## 12. Wording and languages

- Every text a person can read is in `en.json`, including notification titles and channel names.
- Where Android has a text, the text is Android's; Figma's wording is followed only where Android has none or a
  decision says so.
- Button labels say what happens ("Save & Exit", "Capture SOS", "Back to Login"); "Cancel" closes without doing it.
- A title and its message describe the same thing.
- Counts use plural keys (`_one`, `_other`). Layouts allow for longer Hindi and Nepali text: no fixed widths on text.

## 13. Accessibility and test locators

- **Contrast** (WCAG 2.2 AA): text at least 4.5:1 against its background; icons, borders and controls at least 3:1.
- **Font scaling**: text follows the system font size, up to 1.3× (Arpan, 2026-12-25). Android applies the cap:
  `core/ui/Text` sends React Native's own `maxFontSizeMultiplier={MAX_TEXT_SCALE}` on every Text (a caller's own value wins), and every `TextInput`
  sets it too; the app does not grow text itself (Arpan, 2026-12-26). Android 14 and later grows big text less, on its
  own curve. Known gap, accepted by Arpan: above the 1.3 setting React Native still grows line height and letter
  spacing. A Text with `allowFontScaling={false}` keeps its set size and gets no cap. A label in a fixed width that is
  too wide at 1.3× gets `numberOfLines` and `adjustsFontSizeToFit` (bottom bar labels, initials and Home's search
  hint on one line; `AppButton` labels and Home's due banner title on up to two). These labels turn `adjustsFontSizeToFit` on only when the phone's font size is
  above normal (`useShrinkToFit()` in `core/ui/Text`): React Native's shrink loop rounds each size step down, so at
  normal size it would draw them smaller even though they fit (2026-12-26). On Android (RN 0.86) `minimumFontScale` is not read (it is iOS-only); Android
  shrinks such text as far as it must, down to 4 dp. Controls use `minHeight`, not a fixed `height`, so labels never
  clip, except `AppButton`: it keeps its fixed height; a label too wide for one line wraps onto a second line at full
  size, and shrinks only when it would need a third line or its two lines are taller than the button (Arpan,
  2026-12-26). Each screen is checked at 1.3× and at the largest font size.
- **Exception: Home's stat card labels on a phone stay at 12 dp** and do not follow the font size (Arpan,
  2026-12-26). On a 360 dp phone the label column is 66.7 dp and "Completed" is 62.5, so it fits only up to
  1.07×; larger, Android breaks the word in two, and `adjustsFontSizeToFit` does not stop that (the broken word
  still fits in its lines). Tablets have room and scale as usual. `StatCard.tsx` passes `allowFontScaling={false}`
  on a phone.
- **Home patient card: only the ID / age line may wrap**, onto two lines, when it does not fit (a 7-character
  OpenMRS ID with the age needs 101 dp in a 98 dp column on a 360 dp phone). No-break spaces in `home.patientIdAge`
  keep "Age : N" whole. The other card lines stay on one line with an ellipsis (Arpan, 2026-12-26).
- **Line heights of at least 1.2× on Lato text with descenders.** Where Figma sets a line height equal to the font
  size, Android cuts the tails of g, j, p, q and y. Home's greeting, search hint, "PATIENTS (in care)" and card
  name, detail and stage lines use a 1.2× line height, and the gaps around them shrink by the same amount, so
  nothing moves (2026-12-26).
- Every icon-only button (✕, back, eye, edit) has an `accessibilityLabel` from `en.json` and `accessibilityRole="button"`.
- Choices carry their role (`radio`, `checkbox`) and state (`selected`, `checked`, `disabled`).
- An error or an SOS result is announced to the screen reader; a dialog's title is read first when it opens.
- **Every screen keeps its content clear of the status bar, the navigation bar and the keyboard.** `ScreenLayout` and `FormScreenLayout` are the shared shells. A screen may use its own root View instead when it pads its own edges: the top through its navigator header (`brandAppBar`, `patientAppBar`, `patientCaptureAppBar`), or the status bar inset itself under `ownHeader`; the bottom through the safe-area bottom inset, added by the screen or by a bar it draws (`BottomBar` with `useBottomBarSpace()`, the labour action bars); and, with a text field, `KeyboardSafeView` around its body (edge-to-edge: the window no longer resizes for the keyboard). Screens with their own root View today: Home, Timeline, Card Capture, the two registration steps, Patient Registered, Patient Profile, Pregnancy Details, End Shift and Transfer Patients To; Splash draws its picture to the screen edges and has nothing to tap or type near an edge. *(Arpan, 2026-12-26. Until then this said every screen sits in one of the two shells, and only the `ownHeader` screens could use their own root View.)*
- Elements QA automates carry a `testID`, kept in one registry per feature (sign-in: `src/features/auth/testIds.ts`; labour: `src/features/labour-care-guide/testIds.ts`; End Shift:
  `src/features/shift/testIds.ts`; Home: `src/features/home/testIds.ts`). The shared button, choice, text box and dialog accept a `testID`; a dialog names its parts `<id>-close`, `<id>-cancel`, `<id>-confirm`; a password
  field's eye toggle is `<id>-toggle`.

## 14. Known differences to close

| Difference | Where |
|---|---|
| `PickerField` opens a bottom sheet; Figma draws a dropdown card | `core/ui/PickerField.tsx` |
| Choice and form dialogs are drawn as centred dialogs; Figma draws bottom sheets with a ✕ | `EndStageDialogs.tsx` |
| Placeholder and unselected-tab text, the Completed and Missed chips and the field-error red are below 4.5:1 | `theme.ts` |
| The Home stat card label (`homeMutedText` #7F7B92 on the card tints) is about 3.7:1, below 4.5:1; it is Figma's colour (2026-12-24) | `features/home/components/StatCard.tsx` |
| The observations banner's "N Patients" line (`homeMutedText` #7F7B92) is about 3.7:1 on the due card and 3.8:1 on the nothing-due card; Figma's colour (2026-12-25) | `features/home/components/ObservationsBanner.tsx` |
| The patient card ring number in the "soon" tone (`ringSoonNumber` #FBAF00 on white) is about 1.9:1; Figma's colour (2026-12-25) | `features/home/components/HomePatientCard.tsx` |
| "PATIENTS (in care)" (`homeSectionTitle` #7B7690 on white) is about 4.3:1; Figma's colour (2026-12-25) | `features/home/components/HomePatientsHeader.tsx` |
| The green sync icon (`appBarSync` #0FD197 on white) is about 2.0:1 (1.98), below the 3:1 for icons; Figma's colour (2026-12-26) | `core/ui/BrandAppBar.tsx`, `features/shift/components/ShiftHeader.tsx` |
| The empty checkbox outline (`checkboxBorder` #B2AACB on white) is about 2.2:1 (2.21), below the 3:1 for controls; Figma's colour (2026-12-26) | `features/shift/components/PickCheckbox.tsx` (End Shift and Transfer Patients To cards) |
| The bottom bar's inactive item (`bottomBarInactive` #9B97AA on white) is about 2.8:1 (2.84), below 4.5:1 for its label and 3:1 for its icon. Drawn on Home's Patients item since the Home plan's C1.6 (2026-12-27); Alerts and Profile have no handler yet, so they are greyed out instead (2026-12-26). *(Until 2026-12-27 this said it was not drawn yet.)* | `core/ui/BottomBar.tsx` |
| The two registration steps and Pregnancy Details have text fields but no `KeyboardSafeView`: their own `KeyboardAvoidingView` has no `behavior` on Android, so it does nothing there. Not checked on a device (2026-12-26) | `features/patient/components/RegistrationStepLayout.tsx`, `features/pregnancy-details/components/PregnancyDetailsStepLayout.tsx` |
| Controls 44, header buttons 40, compact buttons (40 on a phone, 38 on the 600 dp tablet) and the timeline dot 28 are below 48 dp | `theme.ts` `dimens`; the tablet compact height is `fromFigma(50)` in `core/ui/AppButton.tsx` |
| Lato has no Devanagari letters | `core/ui/Text` |
| Patient registration and its pickers were built before this guidance and draw their own `Modal`s (2026-12-01) | `AppDatePicker`, `AppDropdown`, `PhotoSourceDialog`, `DiscardRegistrationDialog` |

## 15. Before a screen is done

- [ ] Checked on the phone, the 8.7" tablet and the 11" tablet, in portrait (and still usable rotated on a tablet);
  matches its Figma frame on the tablets
- [ ] Every colour and size from the theme, phone sizes included; no hex, no bare numbers in styles
- [ ] Every text in `en.json`; plural keys for counts
- [ ] Feedback uses the pattern of §4, with the shared component; Back closes every dialog
- [ ] Loading, empty, error and read-only states all drawn
- [ ] Touch targets 48 dp; contrast AA; readable at 1.3× font size (the cap)
- [ ] Icon buttons labelled; QA locators set

## 16. What tools enforce

**Nothing in this doc** (2026-12-01). It is guidance: code review and device checks (§15) are where it is used.

<!-- 2026-12-01: the UI lint rules were removed so the conventions are guidance, not a gate. Original table kept for reference:
| Rule | Enforced by |
|---|---|
| `Text` only from `core/ui/Text` | eslint `@typescript-eslint/no-restricted-imports` |
| `Modal` only in the shared dialogs, the End Stage dialogs and the location dropdown | eslint `@typescript-eslint/no-restricted-imports` |
| `ToastAndroid` only in `core/utils/toast.ts` | eslint `@typescript-eslint/no-restricted-imports` |
| No hex colours, no bare numbers in styles, no hard-coded text | **Not enforced yet.** Review only |
| Figma match, contrast, touch size, font scaling, the three devices | Review and device checks (§15) |

`npm run lint` also runs `eslint-rules.test.cjs`, which checks the `Text`, `Modal` and `ToastAndroid` rules fire where they should.
-->

Date handling is not a UI convention: dates go through `core/utils/datetime.ts` and `calendar.ts` (ADR-0010,
`LABOUR_CONVENTIONS.md`).
