# `core/services/photo` — patient profile photo capture

Seven functions. Opens the camera or the gallery and copies what comes back to a
capture named after the patient, in a temp folder. The save moves the capture
into place. Abandoning the registration deletes the capture — and on a new
patient, the saved file a failed save may have left. The sync's photo upload
reads a saved photo as base64, broken into lines as the legacy's Base64.DEFAULT
does. Reset app deletes every photo and capture, and empties the cache, where
the picker leaves its own copies.

## Public surface

```ts
capturePhoto(source: 'camera' | 'gallery', patientUuid: string): Promise<string | null>
isCapturedPhoto(photoPath: string | null, patientUuid: string): boolean
commitPhoto(patientUuid: string): Promise<string>
discardCapturedPhoto(patientUuid: string): Promise<void>
deletePatientPhoto(patientUuid: string): Promise<void>
readPhotoBase64(uri: string): Promise<string | null>
deleteAllPhotos(): void
```

Import from `@/core/services/photo`, never from `./photo` or `./constants`.

## Files

| File | Role |
|---|---|
| `constants.ts` | the directory names, the extension, the capture quality |
| `photo.ts` | the seven functions, and `photoFile()` / `tempPhotoFile()` — the only places an on-disk name is decided |
| `index.ts` | the public surface |
| `__tests__/photo.test.ts` | tests over an in-memory filesystem |

## Why it is built this way

**The service owns the path.** No caller ever builds `patient-photos/<uuid>.jpg`.
If they did, capture and delete could drift apart and the discard would
silently leave the file behind. It is also why `capturePhoto` takes the patient
uuid rather than returning a path the caller must remember — the uuid is enough
to find the file later, which is what the discard path has.

**One flat directory, one file per patient.** The legacy made a *directory* per
patient (`IMAGE_PATH/<uuid>/`) and wrote one file into it. Not carried: a
patient structurally cannot have two profile photos, which is the same reason
`tbl_image_records` keys on the patient uuid. Captures wait in one subfolder,
`temp/`, until the save moves them up.

**`Paths.document`, not `Paths.cache`.** App-private and survives eviction. A
photo the system deleted would leave `patient_photo` pointing at nothing.

**A capture waits in `temp/` until the save.** Each capture empties `temp/` first
and then writes, so a retake replaces the previous capture and a capture left
behind by a killed app is swept. It happens only after the picker returns a
photo, so a cancelled retake leaves the previous capture in place. `commitPhoto`
moves it up with `overwrite: true` — the default is false — and the store calls
it before the database write, so a failed move writes nothing.

**`discardCapturedPhoto` and `deletePatientPhoto` are best effort and never
throw.** Their only caller is the discard path. A failed delete must not stop a
registration being abandoned — the alternative is a user trapped on a form they
asked to leave because a file was locked. It logs and resolves.
`discardCapturedPhoto` deletes the capture on every discard. `deletePatientPhoto`
deletes the saved file, and the store calls it only when abandoning a new
patient — where a failed save may have moved the photo into place — never on an
edit, where that file is a registered patient's.

**Cancel is not an error.** `capturePhoto` returns `null`, and the caller leaves
any existing photo untouched. No toast, no error state.

## What is NOT here

**No UI.** eslint forbids a service importing `core/ui`. The Camera / Gallery
chooser is `core/ui/PhotoSourceDialog.tsx`, rendered by the screen; this module
only acts on a choice already made.

**No permission flow.** `CAMERA`, `READ_MEDIA_IMAGES` and the storage
permissions are declared in `app.config.js` and requested up front by
`SplashScreen` through `core/utils/permissions.ts`, before any screen renders.

**No `use<Name>(enabled)` hook**, unlike `monitor/` and `batteryGuard/`. This
service is not long-lived and has nothing to start or stop at the composition
root — it is called on a tap, a save, the sync's photo upload and Reset app.

**No database write.** The service moves files and returns paths. The store
calls `commitPhoto` before the repository writes `patient_photo` and the
`tbl_image_records` row.

## Known gap

A local note recorded a deliberate **two-quality split** in the legacy capture
that "would be lost by default". That note was deleted on 2026-12-02 and nothing
else specifies what the split is, so `PHOTO_QUALITY` stays a single value (1, the
legacy's 100). Revisit if the split is ever specified against the legacy source;
it belongs here rather than at a call site.

## Tests

`npx jest src/core/services/photo`

The native modules are mocked at the top of the test file in the house style.
`expo-file-system` is replaced with an in-memory filesystem — a `Set` of
existing uris that the tests drive — so the copy target, the temp folder being
emptied, the move and every delete can all be asserted without touching disk.
