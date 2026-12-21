import { Directory, File, Paths } from 'expo-file-system';
import { launchCameraAsync, launchImageLibraryAsync } from 'expo-image-picker';

import { logger } from '@/core/utils/logger';

import { PHOTO_DIRECTORY, PHOTO_EXTENSION, PHOTO_QUALITY, PHOTO_TEMP_DIRECTORY } from './constants';

/**
 * Patient profile photo capture, deletion, and the read for the sync upload.
 *
 * THE SERVICE OWNS THE PATH. Neither caller ever builds
 * `patient-photos/<uuid>.jpg` itself — if they did, capture and delete could
 * drift apart and the discard would silently leave the file behind. That is
 * also why `capturePhoto` takes the patient uuid rather than returning a path
 * the caller then has to remember: the uuid is enough to name the file, so the
 * discard path can find it later knowing only the uuid.
 *
 * No UI in here. eslint forbids a service importing core/ui, and the
 * Camera/Gallery chooser is `core/ui/PhotoSourceDialog.tsx`, rendered by the
 * screen. This module only acts on a choice already made.
 *
 * No permission flow either. CAMERA, READ_MEDIA_IMAGES and the storage
 * permissions are declared in app.config.js and requested up front by
 * SplashScreen via core/utils/permissions.ts, before any screen renders.
 */

export type PhotoSource = 'camera' | 'gallery';

/**
 * Where a saved photo lives. With `tempPhotoFile`, the only places an on-disk
 * name is decided.
 */
function photoFile(patientUuid: string): File {
  return new File(Paths.document, PHOTO_DIRECTORY, `${patientUuid}.${PHOTO_EXTENSION}`);
}

/** Where a capture waits until the save moves it into place. */
function tempPhotoFile(patientUuid: string): File {
  return new File(
    Paths.document,
    PHOTO_DIRECTORY,
    PHOTO_TEMP_DIRECTORY,
    `${patientUuid}.${PHOTO_EXTENSION}`,
  );
}

function tempDirectory(): Directory {
  return new Directory(Paths.document, PHOTO_DIRECTORY, PHOTO_TEMP_DIRECTORY);
}

/**
 * True when `photoPath` is this patient's capture that has not been saved yet.
 * The save asks this to decide whether it brings a new photo. The answer comes
 * from the draft, not the disk, so a retried save gets the same answer.
 */
export function isCapturedPhoto(photoPath: string | null, patientUuid: string): boolean {
  return photoPath !== null && photoPath === tempPhotoFile(patientUuid).uri;
}

/**
 * Moves this patient's capture into place and returns the saved uri.
 *
 * OVERWRITES a saved photo already there — that is what a retake on an edit is.
 * `overwrite` defaults to false, so without it the move would throw.
 *
 * Returns the saved uri even when there is nothing to move. A save retried
 * after a failed database write gets here with the capture already moved, and
 * must still record the photo.
 *
 * NOT best effort, unlike the discard. A failed move rejects, and the caller
 * must not write the database.
 *
 * AWAIT IS LOAD-BEARING, for the same reason as the copy in capturePhoto.
 */
export async function commitPhoto(patientUuid: string): Promise<string> {
  const target = photoFile(patientUuid);
  const captured = tempPhotoFile(patientUuid);

  if (captured.exists) {
    await captured.move(target, { overwrite: true });
  }

  return target.uri;
}

/**
 * Opens the camera or the gallery and copies what comes back to the patient's
 * capture in the temp folder, where it waits until the save moves it into
 * place, returning its uri.
 *
 * Returns `null` when the user cancels — which is NOT an error and must not be
 * surfaced as one. A cancelled capture leaves any existing photo untouched.
 */
export async function capturePhoto(
  source: PhotoSource,
  patientUuid: string,
): Promise<string | null> {
  const result =
    source === 'camera'
      ? await launchCameraAsync({ quality: PHOTO_QUALITY })
      : await launchImageLibraryAsync({ quality: PHOTO_QUALITY });

  if (result.canceled) return null;

  const picked = result.assets[0];
  if (!picked) return null;

  // Empty the temp folder, then write into it. Two jobs at once: a retake
  // replaces the previous capture, and a capture left behind by a registration
  // that never finished — the app was killed — is swept. Only one registration
  // is ever in progress, so nothing in here can belong to a live draft other
  // than this one.
  //
  // AFTER the picker returned a photo, never before: a cancelled retake must
  // leave the previous capture on screen.
  const temp = tempDirectory();
  if (temp.exists) temp.delete();
  temp.create({ intermediates: true });

  const target = tempPhotoFile(patientUuid);

  // AWAIT IS LOAD-BEARING. `copy` became asynchronous in expo-file-system 56
  // (`copySync` is the old behaviour). Returning without it hands back the uri
  // of a file that does not exist yet, and React Native's Image fails a
  // missing local file SILENTLY — no error, no console warning, just an avatar
  // that never fills in. The copy lands a moment later and the Image, having
  // already given up, never retries.
  await new File(picked.uri).copy(target);

  return target.uri;
}

/**
 * Deletes the patient's photo, if there is one.
 *
 * BEST EFFORT, BY DESIGN: it swallows its own errors and always resolves. The
 * only caller is the discard path, where a failed delete must not stop the
 * registration being abandoned — the alternative is a user trapped on a form
 * they asked to leave because a file was locked.
 */
export async function deletePatientPhoto(patientUuid: string): Promise<void> {
  try {
    const file = photoFile(patientUuid);
    if (file.exists) file.delete();
  } catch (error) {
    logger.info('[photo] could not delete the patient photo', error);
  }
}

/**
 * Deletes this patient's capture from the temp folder, if there is one.
 * Never the saved photo: that is `deletePatientPhoto`, and the store calls it
 * only when abandoning a new patient.
 *
 * BEST EFFORT, BY DESIGN: it swallows its own errors and always resolves.
 * The only caller is the discard path, where a failed delete must not stop
 * the registration being abandoned.
 */
export async function discardCapturedPhoto(patientUuid: string): Promise<void> {
  try {
    const file = tempPhotoFile(patientUuid);
    if (file.exists) file.delete();
  } catch (error) {
    logger.info('[photo] could not delete the captured photo', error);
  }
}

/**
 * The saved photo at `uri` as base64, for the sync upload. Null when the file is not there.
 * Broken into lines as the legacy's Base64.DEFAULT does: a "\n" after every 76 characters
 * and one at the end (Base64Utils.java:36). expo's base64() gives one line.
 */
export async function readPhotoBase64(uri: string): Promise<string | null> {
  const file = new File(uri);
  if (!file.exists) return null;
  return (await file.base64()).replace(/.{1,76}/g, '$&\n');
}

/**
 * Reset app only. Deletes every saved photo and capture, and empties the cache,
 * where the picker leaves its own copy of each capture. The legacy Reset app
 * empties the cache, then clears all app data (`HomeActivity.java:2006-2016`).
 */
export function deleteAllPhotos(): void {
  const photos = new Directory(Paths.document, PHOTO_DIRECTORY);
  if (photos.exists) photos.delete();
  for (const item of new Directory(Paths.cache).list()) item.delete();
}
