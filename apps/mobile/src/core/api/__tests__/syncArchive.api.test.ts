import { ApiError, success } from '@ezazi/api-client';
import { File } from 'expo-file-system';

import { PULL_EPOCH } from '@/core/db/schema';

import { downloadFile, hasEzaziNative } from '../../../../modules/ezazi-native';
import { readSyncAuth } from '../syncAuth';

const mockFile = { exists: false, uri: 'file:///docs/pulldata.zip', delete: jest.fn() };

jest.mock('expo-file-system', () => ({
  Paths: { document: 'file:///docs' },
  File: Object.assign(
    jest.fn(() => mockFile),
    { downloadFileAsync: jest.fn() },
  ),
}));
jest.mock('@/core/config/env', () => ({
  env: { SERVER_URL: 'https://erevamp.intelehealth.org' },
}));
jest.mock('../syncAuth', () => ({ readSyncAuth: jest.fn() }));

import { deleteArchive, downloadPullArchive } from '../syncArchive.api';

/**
 * The name is fixed on purpose: the first sync has to find a zip an earlier
 * run left behind, and it has nothing but this path to find it by.
 */

const CREDENTIAL = 'Basic dXNlcjpwdw==';
// expo's download, used only where the native module is missing.
const expoDownload = File.downloadFileAsync as jest.Mock;
// The global mocks in jest.setup.js; each test sets its result.
const download = downloadFile as jest.MockedFunction<typeof downloadFile>;
const hasModule = hasEzaziNative as jest.MockedFunction<typeof hasEzaziNative>;

describe('deleteArchive', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFile.exists = false;
  });

  it('always points at the same file under the document directory', () => {
    deleteArchive();

    expect(File).toHaveBeenCalledWith('file:///docs', 'pulldata.zip');
  });

  it('deletes the zip an earlier run left', () => {
    mockFile.exists = true;

    deleteArchive();

    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });

  it('deletes nothing when there is nothing to delete', () => {
    deleteArchive();

    expect(mockFile.delete).not.toHaveBeenCalled();
  });
});

describe('downloadPullArchive', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFile.exists = false;
    (readSyncAuth as jest.Mock).mockResolvedValue(
      success({ locationUuid: 'loc-1', authorization: CREDENTIAL }),
    );
    hasModule.mockReturnValue(true);
    download.mockResolvedValue(undefined);
    expoDownload.mockResolvedValue(mockFile);
  });

  it('asks page 0 for the epoch, character for character', async () => {
    // Pinned on 2026-11-16 against the request that produced our archive.
    await downloadPullArchive(PULL_EPOCH);

    expect(download).toHaveBeenCalledWith(
      'https://erevamp.intelehealth.org/EMR-Middleware/webapi/pull/pulldata/loc-1/2006-08-22%2022:21:48/0/1000',
      'file:///docs/pulldata.zip',
      { Authorization: CREDENTIAL },
    );
    expect(File).toHaveBeenCalledWith('file:///docs', 'pulldata.zip');
  });

  it('returns where the zip landed, never its bytes', async () => {
    const result = await downloadPullArchive(PULL_EPOCH);

    expect(result).toEqual({ ok: true, data: 'file:///docs/pulldata.zip' });
  });

  it('downloads nothing when setup never stored a credential', async () => {
    (readSyncAuth as jest.Mock).mockResolvedValue({
      ok: false,
      error: new ApiError('api', 'no setup'),
    });

    const result = await downloadPullArchive(PULL_EPOCH);

    expect(download).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });

  it('returns a failure instead of throwing when the download dies', async () => {
    // The native module throws one opaque error, so every failure is 'network'.
    download.mockRejectedValue(new Error('HTTP 500'));

    const result = await downloadPullArchive(PULL_EPOCH);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('network');
    expect(result.error.code).toBe('ARCHIVE_DOWNLOAD_FAILED');
    expect(result.error.message).toContain('HTTP 500');
  });

  it('uses expo download where the native module is missing', async () => {
    hasModule.mockReturnValue(false);

    const result = await downloadPullArchive(PULL_EPOCH);

    expect(result).toEqual(success('file:///docs/pulldata.zip'));
    expect(download).not.toHaveBeenCalled();
    expect(expoDownload).toHaveBeenCalledWith(
      'https://erevamp.intelehealth.org/EMR-Middleware/webapi/pull/pulldata/loc-1/2006-08-22%2022:21:48/0/1000',
      mockFile,
      { headers: { Authorization: CREDENTIAL } },
    );
  });
});
