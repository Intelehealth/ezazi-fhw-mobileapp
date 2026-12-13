import { logApiError } from '@/core/api/errors/logApiError';
import { uploadPersonImage } from '@/core/api/imagesPush.api';
import { imageRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';
import { readPhotoBase64 } from '@/core/services/photo';
import { logger } from '@/core/utils/logger';

/** The legacy ImagesPushDAO.patientProfileImagesPushSync. False when any photo failed. */
export async function patientProfileImagesPush(on: DbHandle): Promise<boolean> {
  let allSent = true;
  for (const { patientuuid, image_path } of imageRepo.findDirtyProfileImages(on)) {
    if (!patientuuid || !image_path) continue;
    let base64EncodedImage: string | null;
    try {
      base64EncodedImage = await readPhotoBase64(image_path);
    } catch (error) {
      logger.info('[sync] a profile photo did not read', error);
      allSent = false;
      continue;
    }
    if (base64EncodedImage === null) {
      logger.info('[sync] a profile photo file is missing; left unsent');
      continue;
    }
    const result = await uploadPersonImage({ person: patientuuid, base64EncodedImage });
    if (!result.ok) {
      logApiError('sync: profile image', result.error);
      allSent = false;
      continue;
    }
    imageRepo.markProfileImageSynced(patientuuid, on);
  }
  return allSent;
}
