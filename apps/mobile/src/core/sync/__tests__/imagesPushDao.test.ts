import { failure, ServerError, success } from '@ezazi/api-client';

import { logApiError } from '@/core/api/errors/logApiError';
import { uploadPersonImage } from '@/core/api/imagesPush.api';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { imageRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';
import { readPhotoBase64 } from '@/core/services/photo';

import { patientProfileImagesPush } from '../imagesPushDao';

jest.mock('@/core/services/photo', () => ({
  readPhotoBase64: jest.fn(),
}));

jest.mock('@/core/api/imagesPush.api', () => ({
  uploadPersonImage: jest.fn(),
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { info: jest.fn(), debug: jest.fn() },
}));

jest.mock('@/core/api/errors/logApiError', () => ({
  logApiError: jest.fn(),
}));

const PATIENT_UUID = '7a1c2d3e-0000-4000-8000-000000000001';
const OTHER_PATIENT_UUID = '7a1c2d3e-0000-4000-8000-000000000002';
const PHOTO_PATH = 'file:///document/patient-photos/first.jpg';
const OTHER_PHOTO_PATH = 'file:///document/patient-photos/second.jpg';

const readPhoto = readPhotoBase64 as jest.MockedFunction<typeof readPhotoBase64>;
const upload = uploadPersonImage as jest.MockedFunction<typeof uploadPersonImage>;
const logError = logApiError as jest.MockedFunction<typeof logApiError>;

describe('patientProfileImagesPush', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    jest.clearAllMocks();
    ctx = await createTestDb();
    db = ctx.db;
    readPhoto.mockResolvedValue('BASE64');
    upload.mockResolvedValue(success(undefined));
  });

  afterEach(() => ctx.close());

  const dirtyUuids = () => imageRepo.findDirtyProfileImages(db).map((image) => image.patientuuid);

  function savePhoto(patientUuid: string, imagePath: string): void {
    imageRepo.upsertProfileImage({ patientUuid, imagePath }, db);
  }

  it('uploads the photo and marks it sent', async () => {
    savePhoto(PATIENT_UUID, PHOTO_PATH);

    const result = await patientProfileImagesPush(db);

    expect(upload).toHaveBeenCalledWith({
      person: PATIENT_UUID,
      base64EncodedImage: 'BASE64',
    });
    expect(readPhoto).toHaveBeenCalledWith(PHOTO_PATH);
    expect(dirtyUuids()).toEqual([]);
    expect(result).toBe(true);
  });

  it('leaves a failed upload dirty, tries the next photo, and returns false', async () => {
    savePhoto(PATIENT_UUID, PHOTO_PATH);
    savePhoto(OTHER_PATIENT_UUID, OTHER_PHOTO_PATH);
    upload.mockResolvedValueOnce(failure(new ServerError()));

    const result = await patientProfileImagesPush(db);

    expect(dirtyUuids()).toEqual([PATIENT_UUID]);
    expect(upload).toHaveBeenCalledTimes(2);
    expect(logError).toHaveBeenCalled();
    expect(result).toBe(false);
  });

  it('leaves a missing file unsent, still sends the next photo, and returns true', async () => {
    savePhoto(PATIENT_UUID, PHOTO_PATH);
    savePhoto(OTHER_PATIENT_UUID, OTHER_PHOTO_PATH);
    readPhoto.mockResolvedValueOnce(null);

    const result = await patientProfileImagesPush(db);

    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload).toHaveBeenCalledWith({
      person: OTHER_PATIENT_UUID,
      base64EncodedImage: 'BASE64',
    });
    expect(dirtyUuids()).toEqual([PATIENT_UUID]);
    expect(result).toBe(true);
  });

  it('leaves a failed read dirty, tries the next photo, and returns false', async () => {
    savePhoto(PATIENT_UUID, PHOTO_PATH);
    savePhoto(OTHER_PATIENT_UUID, OTHER_PHOTO_PATH);
    readPhoto.mockRejectedValueOnce(new Error('read failed'));

    const result = await patientProfileImagesPush(db);

    expect(dirtyUuids()).toEqual([PATIENT_UUID]);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(result).toBe(false);
  });

  it('does nothing on an empty queue', async () => {
    const result = await patientProfileImagesPush(db);

    expect(upload).not.toHaveBeenCalled();
    expect(result).toBe(true);
  });
});
