import { launchCameraAsync, launchImageLibraryAsync } from 'expo-image-picker';

import {
  capturePhoto,
  commitPhoto,
  deleteAllPhotos,
  deletePatientPhoto,
  discardCapturedPhoto,
  isCapturedPhoto,
  readPhotoBase64,
} from '../photo';
import { PHOTO_DIRECTORY, PHOTO_QUALITY } from '../constants';

// A tiny in-memory filesystem. `mockExistingUris` is what the tests drive:
// anything in it reports `exists`, and `delete()` removes it. Both classes
// record their instances so a test can assert on the copy target without
// having to reach through the module.
const mockExistingUris = new Set<string>();
const mockBase64 = jest.fn(async () => 'BASE64');
const mockFiles: MockFile[] = [];
const mockDirectories: MockDirectory[] = [];

/**
 * `copy` resolves on a LATER TICK, and that is the point.
 *
 * It used to be `jest.fn()` — synchronous, returning undefined — which made a
 * missing `await` in the service invisible: the fake file appeared instantly
 * whether or not anyone waited for it. The real `copy` has been asynchronous
 * since expo-file-system 56, and a service that does not wait hands back the
 * uri of a file that is not there yet. A timer, not a resolved promise, is
 * what makes that observable: microtasks alone would still have drained by
 * the time an `await capturePhoto(...)` resumed.
 */
const settleOnALaterTick = () => new Promise((resolve) => setTimeout(resolve, 0));

class MockFile {
  uri: string;
  base64 = mockBase64;
  delete = jest.fn(() => {
    mockExistingUris.delete(this.uri);
  });
  copy = jest.fn(async (destination: { uri: string }) => {
    await settleOnALaterTick();
    mockExistingUris.add(destination.uri);
  });
  move = jest.fn(async (destination: { uri: string }) => {
    await settleOnALaterTick();
    mockExistingUris.delete(this.uri);
    mockExistingUris.add(destination.uri);
    this.uri = destination.uri;
  });

  constructor(...parts: unknown[]) {
    this.uri = parts.map(String).join('/');
    mockFiles.push(this);
  }

  get exists(): boolean {
    return mockExistingUris.has(this.uri);
  }
}

class MockDirectory {
  uri: string;
  create = jest.fn(() => {
    mockExistingUris.add(this.uri);
  });
  /** Removes the folder and everything under it, as the real one does. */
  delete = jest.fn(() => {
    for (const uri of [...mockExistingUris]) {
      if (uri === this.uri || uri.startsWith(`${this.uri}/`)) mockExistingUris.delete(uri);
    }
  });

  list = jest.fn(() =>
    [...mockExistingUris]
      .filter((uri) => uri.startsWith(`${this.uri}/`))
      .map((uri) => new MockFile(uri)),
  );

  constructor(...parts: unknown[]) {
    this.uri = parts.map(String).join('/');
    mockDirectories.push(this);
  }

  get exists(): boolean {
    return mockExistingUris.has(this.uri);
  }
}

jest.mock('expo-file-system', () => ({
  Paths: { document: 'file:///document', cache: 'file:///cache' },
  File: jest.fn((...parts: unknown[]) => new MockFile(...parts)),
  Directory: jest.fn((...parts: unknown[]) => new MockDirectory(...parts)),
}));

jest.mock('expo-image-picker', () => ({
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { info: jest.fn(), debug: jest.fn() },
}));

const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const DIRECTORY_URI = `file:///document/${PHOTO_DIRECTORY}`;
const TARGET_URI = `${DIRECTORY_URI}/${PATIENT_UUID}.jpg`;
const TEMP_DIRECTORY_URI = `${DIRECTORY_URI}/temp`;
const TEMP_URI = `${TEMP_DIRECTORY_URI}/${PATIENT_UUID}.jpg`;

const camera = launchCameraAsync as jest.MockedFunction<typeof launchCameraAsync>;
const gallery = launchImageLibraryAsync as jest.MockedFunction<typeof launchImageLibraryAsync>;

/** What the picker returns when the user actually picked something. */
function picked(uri: string) {
  return { canceled: false as const, assets: [{ uri }] };
}

function cancelled() {
  return { canceled: true as const, assets: null };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockExistingUris.clear();
  mockFiles.length = 0;
  mockDirectories.length = 0;
});

describe('capturePhoto', () => {
  it('returns the patient-named target uri, not the picker\'s own uri', async () => {
    camera.mockResolvedValue(picked('file:///cache/IMG_8812.jpg') as never);

    const result = await capturePhoto('camera', PATIENT_UUID);

    // The whole point of the service owning the path: callers get a stable
    // name derived from the uuid, never the picker's temporary location.
    expect(result).toBe(TEMP_URI);
  });

  it('copies the picked file to the target', async () => {
    camera.mockResolvedValue(picked('file:///cache/IMG_8812.jpg') as never);

    await capturePhoto('camera', PATIENT_UUID);

    const source = mockFiles.find((f) => f.uri === 'file:///cache/IMG_8812.jpg');
    expect(source?.copy).toHaveBeenCalledTimes(1);
    expect(source?.copy).toHaveBeenCalledWith(expect.objectContaining({ uri: TEMP_URI }));
  });

  // REGRESSION, 2026-11-25. The service called `copy` without awaiting it, so
  // it resolved with the uri of a file that did not exist yet. Nothing threw:
  // React Native's Image fails a missing local file silently, so the avatar
  // simply never filled in, from either source, every time.
  //
  // "Was it called" is not enough here — only "had it finished" catches this.
  it('does not resolve until the copied file is actually on disk', async () => {
    camera.mockResolvedValue(picked('file:///cache/IMG_8812.jpg') as never);

    const result = await capturePhoto('camera', PATIENT_UUID);

    expect(result).toBe(TEMP_URI);
    expect(mockExistingUris.has(TEMP_URI)).toBe(true);
  });

  it('opens the gallery, not the camera, for the gallery source', async () => {
    gallery.mockResolvedValue(picked('file:///cache/pick.jpg') as never);

    await capturePhoto('gallery', PATIENT_UUID);

    expect(gallery).toHaveBeenCalledTimes(1);
    expect(camera).not.toHaveBeenCalled();
  });

  it('asks for full quality', async () => {
    camera.mockResolvedValue(picked('file:///cache/a.jpg') as never);

    await capturePhoto('camera', PATIENT_UUID);

    expect(camera).toHaveBeenCalledWith({ quality: PHOTO_QUALITY });
  });

  it('returns null when the user cancels, and copies nothing', async () => {
    camera.mockResolvedValue(cancelled() as never);

    const result = await capturePhoto('camera', PATIENT_UUID);

    // A cancel is not an error and must leave any existing photo alone.
    expect(result).toBeNull();
    expect(mockFiles.every((f) => f.copy.mock.calls.length === 0)).toBe(true);
  });

  it('returns null when the picker reports success but hands back nothing', async () => {
    camera.mockResolvedValue({ canceled: false, assets: [] } as never);

    await expect(capturePhoto('camera', PATIENT_UUID)).resolves.toBeNull();
  });

  it('creates the temp folder, parents included', async () => {
    camera.mockResolvedValue(picked('file:///cache/a.jpg') as never);

    await capturePhoto('camera', PATIENT_UUID);

    const temp = mockDirectories.find((d) => d.uri === TEMP_DIRECTORY_URI);
    expect(temp?.create).toHaveBeenCalledTimes(1);
    expect(temp?.create).toHaveBeenCalledWith({ intermediates: true });
  });

  // A retake replaces the previous capture, and a capture left behind by a
  // killed app is swept, both by the same emptying.
  it('empties the temp folder before writing', async () => {
    const leftover = `${TEMP_DIRECTORY_URI}/leftover.jpg`;
    mockExistingUris.add(TEMP_DIRECTORY_URI);
    mockExistingUris.add(TEMP_URI);
    mockExistingUris.add(leftover);
    camera.mockResolvedValue(picked('file:///cache/second.jpg') as never);

    await capturePhoto('camera', PATIENT_UUID);

    expect(mockExistingUris.has(leftover)).toBe(false);
    expect(mockExistingUris.has(TEMP_URI)).toBe(true);
  });

  it('never touches the saved photo', async () => {
    mockExistingUris.add(TARGET_URI);
    camera.mockResolvedValue(picked('file:///cache/a.jpg') as never);

    await capturePhoto('camera', PATIENT_UUID);

    expect(mockExistingUris.has(TARGET_URI)).toBe(true);
  });

  it('leaves the temp folder alone when the user cancels', async () => {
    mockExistingUris.add(TEMP_DIRECTORY_URI);
    mockExistingUris.add(TEMP_URI);
    camera.mockResolvedValue(cancelled() as never);

    await capturePhoto('camera', PATIENT_UUID);

    // A cancelled retake must leave the previous capture on screen.
    expect(mockExistingUris.has(TEMP_URI)).toBe(true);
    expect(mockDirectories.every((d) => d.delete.mock.calls.length === 0)).toBe(true);
  });
});

describe('isCapturedPhoto', () => {
  it('is true for this patient\'s capture in the temp folder', () => {
    expect(isCapturedPhoto(TEMP_URI, PATIENT_UUID)).toBe(true);
  });

  it('is false for the saved photo', () => {
    expect(isCapturedPhoto(TARGET_URI, PATIENT_UUID)).toBe(false);
  });

  it('is false when there is no photo', () => {
    expect(isCapturedPhoto(null, PATIENT_UUID)).toBe(false);
  });

  it('is false for another patient\'s capture', () => {
    const otherTempUri = `${DIRECTORY_URI}/temp/0b7d2e4c-9a13-4f6e-8c25-7e1a3b9d5f42.jpg`;

    expect(isCapturedPhoto(otherTempUri, PATIENT_UUID)).toBe(false);
  });
});

describe('commitPhoto', () => {
  it('moves the capture into place and returns the saved uri', async () => {
    mockExistingUris.add(TEMP_URI);

    const result = await commitPhoto(PATIENT_UUID);

    expect(result).toBe(TARGET_URI);
    expect(mockExistingUris.has(TARGET_URI)).toBe(true);
    expect(mockExistingUris.has(TEMP_URI)).toBe(false);
  });

  it('overwrites a saved photo', async () => {
    mockExistingUris.add(TEMP_URI);
    mockExistingUris.add(TARGET_URI);

    await commitPhoto(PATIENT_UUID);

    // Found by its call, not its uri: the move has changed the uri by now.
    const moved = mockFiles.find((f) => f.move.mock.calls.length > 0);
    expect(moved?.move).toHaveBeenCalledWith(expect.objectContaining({ uri: TARGET_URI }), {
      overwrite: true,
    });
  });

  // A save retried after a failed database write finds the capture already
  // moved, and must still record the photo.
  it('returns the saved uri when there is nothing to move', async () => {
    const result = await commitPhoto(PATIENT_UUID);

    expect(result).toBe(TARGET_URI);
    expect(mockFiles.every((f) => f.move.mock.calls.length === 0)).toBe(true);
  });

  it('does not resolve until the move has finished', async () => {
    mockExistingUris.add(TEMP_URI);

    await commitPhoto(PATIENT_UUID);

    expect(mockExistingUris.has(TARGET_URI)).toBe(true);
  });
});

describe('deletePatientPhoto', () => {
  it('deletes the patient photo when there is one', async () => {
    mockExistingUris.add(TARGET_URI);

    await deletePatientPhoto(PATIENT_UUID);

    const target = mockFiles.find((f) => f.uri === TARGET_URI);
    expect(target?.delete).toHaveBeenCalledTimes(1);
  });

  it('does nothing when there is no photo', async () => {
    await deletePatientPhoto(PATIENT_UUID);

    const target = mockFiles.find((f) => f.uri === TARGET_URI);
    expect(target?.delete).not.toHaveBeenCalled();
  });

  it('resolves even when the delete throws', async () => {
    mockExistingUris.add(TARGET_URI);
    const throwingFile = {
      uri: TARGET_URI,
      get exists() {
        return true;
      },
      delete: jest.fn(() => {
        throw new Error('EBUSY');
      }),
    };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('expo-file-system') as { File: jest.Mock };
    fs.File.mockImplementationOnce(() => throwingFile);

    // Best effort by design: a locked file must not trap the user on a form
    // they asked to leave.
    await expect(deletePatientPhoto(PATIENT_UUID)).resolves.toBeUndefined();
    expect(throwingFile.delete).toHaveBeenCalled();
  });
});

describe('discardCapturedPhoto', () => {
  it('deletes the capture when there is one', async () => {
    mockExistingUris.add(TEMP_URI);

    await discardCapturedPhoto(PATIENT_UUID);

    const capture = mockFiles.find((f) => f.uri === TEMP_URI);
    expect(capture?.delete).toHaveBeenCalledTimes(1);
    expect(mockExistingUris.has(TEMP_URI)).toBe(false);
  });

  it('does nothing when there is none', async () => {
    await discardCapturedPhoto(PATIENT_UUID);

    expect(mockFiles.every((f) => f.delete.mock.calls.length === 0)).toBe(true);
  });

  it('resolves even when the delete throws', async () => {
    mockExistingUris.add(TEMP_URI);
    const throwingFile = {
      uri: TEMP_URI,
      get exists() {
        return true;
      },
      delete: jest.fn(() => {
        throw new Error('EBUSY');
      }),
    };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('expo-file-system') as { File: jest.Mock };
    fs.File.mockImplementationOnce(() => throwingFile);

    // Best effort by design, like deletePatientPhoto.
    await expect(discardCapturedPhoto(PATIENT_UUID)).resolves.toBeUndefined();
    expect(throwingFile.delete).toHaveBeenCalled();
  });

  it('never touches the saved photo', async () => {
    mockExistingUris.add(TARGET_URI);
    mockExistingUris.add(TEMP_URI);

    await discardCapturedPhoto(PATIENT_UUID);

    expect(mockExistingUris.has(TARGET_URI)).toBe(true);
    expect(mockExistingUris.has(TEMP_URI)).toBe(false);
  });
});

describe('readPhotoBase64', () => {
  it('reads a saved photo as base64', async () => {
    mockExistingUris.add(TARGET_URI);

    await expect(readPhotoBase64(TARGET_URI)).resolves.toBe('BASE64\n');
  });

  it('ends every 76 characters and the last line with a line break', async () => {
    mockExistingUris.add(TARGET_URI);
    const a = 'A'.repeat(76);
    const b = 'B'.repeat(76);
    mockBase64.mockResolvedValueOnce(`${a}${b}CCCC`);
    await expect(readPhotoBase64(TARGET_URI)).resolves.toBe(`${a}\n${b}\nCCCC\n`);

    mockBase64.mockResolvedValueOnce(`${a}${b}`); // a whole number of lines: no extra break
    await expect(readPhotoBase64(TARGET_URI)).resolves.toBe(`${a}\n${b}\n`);
  });

  it('returns null when the file is not there, and reads nothing', async () => {
    await expect(readPhotoBase64(TARGET_URI)).resolves.toBeNull();
    expect(mockBase64).not.toHaveBeenCalled();
  });

  it('rejects when the read fails', async () => {
    mockExistingUris.add(TARGET_URI);
    const failed = new Error('read failed');
    mockBase64.mockRejectedValueOnce(failed);

    // The upload catches it for that one photo; nothing is swallowed here.
    await expect(readPhotoBase64(TARGET_URI)).rejects.toBe(failed);
  });
});

describe('deleteAllPhotos', () => {
  it("deletes every saved photo, every capture and the picker's cache copies", () => {
    mockExistingUris.add(DIRECTORY_URI);
    mockExistingUris.add(TARGET_URI);
    mockExistingUris.add(TEMP_URI);
    mockExistingUris.add('file:///cache/ImagePicker/x.jpg');

    deleteAllPhotos();

    expect(mockExistingUris.size).toBe(0);
  });

  it('does not throw when there is nothing to delete', () => {
    expect(() => deleteAllPhotos()).not.toThrow();
    expect(mockDirectories.find((d) => d.uri === DIRECTORY_URI)?.delete).not.toHaveBeenCalled();
  });
});
