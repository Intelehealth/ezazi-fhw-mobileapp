import { ApiError, failure, success } from '@ezazi/api-client';
import type { ApiResult } from '@ezazi/api-client';
import { File, Paths } from 'expo-file-system';

import { downloadFile, hasEzaziNative } from '../../../modules/ezazi-native';

import { readSyncAuth } from './syncAuth';
import { FIRST_PULL_PAGE, pullDataUrl } from './syncUrls';

/** One fixed name, so the first sync can find and delete a zip an earlier run left. */
const ARCHIVE_FILENAME = 'pulldata.zip';

function archiveFile(): File {
  return new File(Paths.document, ARCHIVE_FILENAME);
}

/**
 * The first sync calls this before it downloads and after the cursor has moved.
 * A zip on disk is never read.
 */
export function deleteArchive(): void {
  const file = archiveFile();
  if (file.exists) file.delete();
}

/** Streams straight to disk; axios, the traffic log and DevTools never see it. */
export async function downloadPullArchive(cursor: string): Promise<ApiResult<string>> {
  const auth = await readSyncAuth();
  if (!auth.ok) return auth;
  try {
    const url = pullDataUrl(auth.data.locationUuid, cursor, FIRST_PULL_PAGE);
    const headers = { Authorization: auth.data.authorization };
    if (!hasEzaziNative()) {
      // No native module (iOS): expo's own download, as before.
      const saved = await File.downloadFileAsync(url, archiveFile(), { headers });
      return success(saved.uri);
    }
    const file = archiveFile();
    await downloadFile(url, file.uri, headers); // the legacy's 600 s waits
    return success(file.uri);
  } catch (error: unknown) {
    // The native error has no kind. Its text goes in the message, which logApiError prints.
    return failure(
      new ApiError('network', String(error), { code: 'ARCHIVE_DOWNLOAD_FAILED', cause: error }),
    );
  }
}
