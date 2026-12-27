# patient registration

Ported from `elcg-fhw-mobileapp`'s `activities/addNewPatient` package. Built, not
stubbed — a completed registration writes a `tbl_patient` row, its attributes
and its profile-image record. The same two steps also edit a registered patient.

| Ticket | Screen | File | Legacy |
|---|---|---|---|
| — | Personal details | `screens/PatientPersonalInfoScreen.tsx` | `PatientPersonalInfoFragment` |
| — | Address details | `screens/PatientAddressInfoScreen.tsx` | `PatientAddressInfoFragment` |
| — | the chrome both sit in | `components/RegistrationStepLayout.tsx` | `AddNewPatientActivity` |
| — | Registered popup (where a save lands) | `screens/PatientPopupScreen.tsx` | — |
| — | Patient profile | `screens/PatientDetailScreen.tsx` | `PatientDetailActivity` |

*(No ticket numbers: this port was planned in local notes rather than against a
sprint ticket. Fill the column in if one is raised.)*

## The shape, and why it is not the legacy's

`AddNewPatientActivity` is **one** Activity holding **one** `FrameLayout`. It
swaps the two fragments with `.replace()` and no back stack, and both fragments
mutate the **same** `PatientDTO` held in `PatientRegistrationDraft.kt` — so
anything a step forgot to copy back before navigating was lost.

Here the two halves are named and separate:

```
domain/        personalInfoForm.schema.ts   addressInfoForm.schema.ts
               addressMaster.ts  +  state_district_tehsil.json
stores/        registrationDraft.store.ts   { mode, patientUuid, editOrigin, startedAt, personal, address, isSaving, endAfterSave }
               useRegisteredPatient.ts      the detail screens' live read
               openVisit.ts                 Start Visit's open-visit read: at the tap, and on focus for its label
data/          registration.repository.ts   the mapper — the ONE place a field becomes a column
components/    the chrome, shared by both screens
screens/       one file per step, plus addressLayoutSeam.ts
```

Each screen owns only its own half; the store parks both; the repository turns
the pair into a row. "Which column does this field become" lives in one file.

## The seam

```
screen → registrationDraft.store → registration.repository → core/useCases/patientWrites → SQLite
```

A screen **cannot** import `features/*/data` — eslint blocks presentation from
reaching the data layer, which is why the store sits in the middle rather than
the button calling the repository. The store is also where the in-flight guard
lives: `patientUuid` is a fixed primary key, so a double tap is a collision, not
a second patient.

## Deliberate deviations from the legacy

| The legacy | Here | Why |
|---|---|---|
| Mints the patient uuid lazily, inside `resolveUuid()` | Minted on entry, in `startRegistration` | The Activity had no entry hook that owned the draft; a store does. Removes every "does a uuid exist yet" check |
| Validates on every keystroke, with rules that disagree with its own submit rules | `reValidateMode: 'onSubmit'` plus `clearErrors` on type | The house pattern. The legacy's live and submit rules genuinely differed — a field of spaces passed submit |
| Writes attribute rows BEFORE the patient row they point at | Parent first, one `transact()` | Only safe there because `PRAGMA foreign_keys` is off. Enabling it would fail every legacy registration |
| Writes an attribute with `''` as its type uuid when the lookup misses | Skips the row and logs | Those rows resolve to nothing on read-back and ship an empty type on push |
| Hardware back abandons from either step | Guarded on the bottom step only: step 1 when registering, the open step when editing | The legacy had no back stack, so system back could only mean "leave". Here step 2 sits on step 1, and the Back button already means "step back". An edit opens one step on top of the screen it came from, so that step is the bottom |
| Village restricted to 52 ASCII letters | Spaces, hyphens and apostrophes allowed | "Navi Mumbai" could not be typed |
| Three steps on one build flavour | Two | The obstetric step is visit/encounter/obs data now, collected on its own screen |

## What is NOT here

- **The visit screens.** Start Visit on both detail screens reads her open visit at
  the tap (`stores/openVisit.ts`): none opens `PregnancyDetails`
  (`features/pregnancy-details`), an open one opens the Timeline. Neither screen
  lives in this feature. On the profile, a patient another nurse registered (her
  `creatoruuid` empty, or neither the logged-in nurse's OpenMRS user uuid, read by
  `stores/loggedInUser.ts`, nor her provider uuid) gets Start Visit disabled and no
  Edit, as the legacy (`PatientDetailActivity.java:368-388`). The button reads
  "Current Visit Timeline" when she has an open visit (`useOpenVisitUuid`, read before
  the first draw and again each time the screen comes into view, as the legacy's
  onCreate and onResume).
- **Any push.** A saved patient sits `SYNC_DIRTY` until a sync sends it. The
  push lives in `core/sync`. `submitRegistration` starts a sync after a save and
  does not wait for it; the app bar's sync icon starts one too. Logout starts one in
  the background, and Reset app pushes first and waits, but nothing calls the
  Reset app store yet — see ARCHITECTURE_RULES §10. (Built 2026-12-15: step
  TRIG-7, commit `6c0d7b1`. Until then this said the sync module had no
  transport and no orchestrator, so nothing sends it.) (Logout and Reset app
  built 2026-12-15: steps TRIG-8 to TRIG-10. Until then this said they do not
  push yet.) (The location uuid is no longer a
  blocker: Setup writes it to secure storage, and `buildPushData` in
  `core/sync` takes it as a parameter.)
- **The Privacy Notice step.** Skipped for now; Home's Add Patient button goes
  straight to step 1. Restoring it is that one destination changing back.
- **Gender and country as form fields.** Gender is a write-side `'F'` constant in
  `createPatient`; country comes from `clientConfig.countryName`. Both render as
  disabled fields and neither is in a schema.

## Where the detail lives

`.notes/PATIENT_REGISTRATION.md` (local, gitignored) holds the settled
decisions, how create and edit work end to end, the legacy behaviour this port
follows or departs from, the traps, and what is still open. Read it before
changing anything shared.

## Tests

```
npx jest src/features/patient src/core/services/photo
```

`data/__tests__/registration.repository.test.ts` is the one that matters: it
drives a filled draft into a real in-memory SQLite built from the shipped
`drizzle/` journal, so it fails if the migrations drift from `schema.ts`.
