import {
  failure,
  mapAxiosError,
  NetworkError,
  ServerError,
  success,
  TimeoutError,
  UnauthorizedError,
} from '@ezazi/api-client';
import type { ApiResult } from '@ezazi/api-client';
import { eq } from 'drizzle-orm';

import { logApiError } from '@/core/api/errors/logApiError';
import { pullData, pushData } from '@/core/api/sync.api';
import { deleteArchive, downloadPullArchive } from '@/core/api/syncArchive.api';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { APP_STATE_ID } from '@/core/db/init';
import { appStateRepo, imageRepo } from '@/core/db/repositories';
import { PULL_EPOCH } from '@/core/db/repositories/appState';
import { appState, patient, patientAttribute } from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';
import { secureStorage } from '@/core/services/storage/secure-storage';
import type { PullData } from '@/core/sync/models/pull/pullDto';
import { logger } from '@/core/utils/logger';

import { patientProfileImagesPush } from '../imagesPushDao';
import { pullAllPages } from '../pullAllPages';
import { readPullArchive } from '../readPullArchive';
import { withRetry } from '../retry';
import {
  hasPendingPush,
  initialSync,
  periodicSync,
  pushBeforeReset,
  syncBackground,
  syncForeground,
} from '../syncUtils';

let mockDb: DbHandle;

jest.mock('@/core/db', () => ({ getDb: () => mockDb }));

jest.mock('@/core/api/syncArchive.api', () => ({
  deleteArchive: jest.fn(),
  downloadPullArchive: jest.fn(),
}));

jest.mock('@/core/api/sync.api', () => ({
  pullData: jest.fn(),
  pushData: jest.fn(),
}));

jest.mock('../readPullArchive', () => ({
  readPullArchive: jest.fn(),
}));

jest.mock('../imagesPushDao', () => ({
  patientProfileImagesPush: jest.fn(async () => true),
}));

jest.mock('../pullAllPages', () => ({
  pullAllPages: jest.fn(),
}));

jest.mock('../retry', () => ({
  withRetry: jest.fn((call: () => unknown) => call()),
}));

jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn() },
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { error: jest.fn(), info: jest.fn() },
}));

jest.mock('@/core/api/errors/logApiError', () => ({
  logApiError: jest.fn(),
}));

const ARCHIVE_PATH = 'file:///document/pulldata.zip';
const CURSOR = '2026-12-01 10:00:00';
const LOCATION_UUID = '1a2b3c4d-0000-4000-8000-000000000001';
const PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000001';
const OTHER_PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000002';
const ATTRIBUTE_UUID = '3c4d5e6f-0000-4000-8000-000000000001';
const ATTRIBUTE_TYPE_UUID = '4d5e6f70-0000-4000-8000-0000000000a1';

const PAGE: PullData = { pullexecutedtime: CURSOR };
const PAGE_RESULT = success(PAGE);

const removeArchive = deleteArchive as jest.MockedFunction<typeof deleteArchive>;
const download = downloadPullArchive as jest.MockedFunction<typeof downloadPullArchive>;
const readArchive = readPullArchive as jest.MockedFunction<typeof readPullArchive>;
const sendPush = pushData as jest.MockedFunction<typeof pushData>;
const fetchPage = pullData as jest.MockedFunction<typeof pullData>;
const pushPhotos = patientProfileImagesPush as jest.MockedFunction<typeof patientProfileImagesPush>;
const walkPages = pullAllPages as jest.MockedFunction<typeof pullAllPages>;
const retry = withRetry as jest.MockedFunction<typeof withRetry>;
const readLocation = secureStorage.get as jest.MockedFunction<typeof secureStorage.get>;
const logError = logApiError as jest.MockedFunction<typeof logApiError>;
const logStopped = logger.error as jest.MockedFunction<typeof logger.error>;

const order = (call: { mock: { invocationCallOrder: number[] } }, index: number): number =>
  call.mock.invocationCallOrder[index];

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('syncUtils', () => {
  let ctx: TestDb;

  beforeEach(async () => {
    jest.clearAllMocks();
    ctx = await createTestDb();
    mockDb = ctx.db;
    download.mockResolvedValue(success(ARCHIVE_PATH));
    readArchive.mockResolvedValue(undefined);
    retry.mockImplementation((call) => call());
    readLocation.mockResolvedValue(LOCATION_UUID);
    sendPush.mockResolvedValue(success({ status: 'OK', data: {} }));
    fetchPage.mockResolvedValue(PAGE_RESULT);
    pushPhotos.mockResolvedValue(true);
    walkPages.mockResolvedValue(undefined);
  });

  afterEach(() => ctx.close());

  describe('initialSync', () => {
    it('deletes any zip, downloads a fresh one, reads it, then deletes it', async () => {
      const result = await initialSync();

      expect(result).toBe(true);
      expect(download).toHaveBeenCalledWith(PULL_EPOCH);
      expect(readArchive).toHaveBeenCalledWith(ARCHIVE_PATH, mockDb);
      expect(removeArchive).toHaveBeenCalledTimes(2);
      expect(order(removeArchive, 0)).toBeLessThan(order(download, 0));
      expect(order(download, 0)).toBeLessThan(order(readArchive, 0));
      expect(order(readArchive, 0)).toBeLessThan(order(removeArchive, 1));
    });

    it('stops when the download fails, and reads nothing', async () => {
      download.mockResolvedValue(failure(new NetworkError()));

      const result = await initialSync();

      expect(result).toBe(false);
      expect(readArchive).not.toHaveBeenCalled();
      expect(removeArchive).toHaveBeenCalledTimes(1);
      expect(order(removeArchive, 0)).toBeLessThan(order(download, 0));
      expect(logError).toHaveBeenCalled();
      expect(logStopped).not.toHaveBeenCalled();
    });

    it('logs a code error from the read and stops', async () => {
      readArchive.mockRejectedValue(new Error('the zip was not readable'));

      const result = await initialSync();

      expect(result).toBe(false);
      expect(removeArchive).toHaveBeenCalledTimes(1);
      expect(order(removeArchive, 0)).toBeLessThan(order(download, 0));
      expect(logStopped).toHaveBeenCalled();
      expect(logError).not.toHaveBeenCalled();
    });
  });

  describe('periodicSync', () => {
    beforeEach(() => {
      mockDb.insert(appState).values({ id: APP_STATE_ID }).run();
      appStateRepo.setPullCursor(CURSOR, mockDb);
    });

    function insertDirtyPatient(uuid: string): void {
      mockDb
        .insert(patient)
        .values({
          uuid,
          first_name: 'Asha',
          last_name: 'Patil',
          voided: VOIDED_NO,
          sync: SYNC_DIRTY,
        })
        .run();
    }

    const patientSync = (uuid: string) =>
      mockDb.select().from(patient).where(eq(patient.uuid, uuid)).get()?.sync;

    const attributeSync = (uuid: string) =>
      mockDb.select().from(patientAttribute).where(eq(patientAttribute.uuid, uuid)).get()?.sync;

    it('skips the push call when there is nothing to send, and still pulls', async () => {
      const result = await periodicSync();

      expect(result).toBe(true);
      expect(sendPush).not.toHaveBeenCalled();
      expect(walkPages).toHaveBeenCalledTimes(1);
    });

    it('sends a dirty patient, saves the reply, then pulls', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(
        success({ status: 'OK', data: { patientlist: [{ uuid: PATIENT_UUID, sync: true }] } }),
      );

      const result = await periodicSync();

      expect(result).toBe(true);
      expect(sendPush).toHaveBeenCalledTimes(1);
      expect(sendPush.mock.calls[0][0].patients[0].person).toBe(PATIENT_UUID);
      expect(patientSync(PATIENT_UUID)).toBe(SYNC_CLEAN);
      expect(order(sendPush, 0)).toBeLessThan(order(walkPages, 0));
    });

    it('leaves a patient the reply does not name dirty, and still pulls', async () => {
      insertDirtyPatient(PATIENT_UUID);
      insertDirtyPatient(OTHER_PATIENT_UUID);
      sendPush.mockResolvedValue(
        success({ status: 'OK', data: { patientlist: [{ uuid: PATIENT_UUID, sync: true }] } }),
      );

      const result = await periodicSync();

      expect(result).toBe(true);
      expect(patientSync(PATIENT_UUID)).toBe(SYNC_CLEAN);
      expect(patientSync(OTHER_PATIENT_UUID)).toBe(SYNC_DIRTY);
      expect(walkPages).toHaveBeenCalledTimes(1);
    });

    it('builds the body once, so every retry sends the same object', async () => {
      insertDirtyPatient(PATIENT_UUID);
      retry.mockImplementation(async (call) => {
        await call();
        await call();
        return call();
      });

      await periodicSync();

      expect(sendPush).toHaveBeenCalledTimes(3);
      expect(sendPush.mock.calls[1][0]).toBe(sendPush.mock.calls[0][0]);
      expect(sendPush.mock.calls[2][0]).toBe(sendPush.mock.calls[0][0]);
    });

    it('saves the reply against the request that went out, not a rebuilt one', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockImplementation(async () => {
        mockDb
          .insert(patientAttribute)
          .values({
            uuid: ATTRIBUTE_UUID,
            patientuuid: PATIENT_UUID,
            person_attribute_type_uuid: ATTRIBUTE_TYPE_UUID,
            value: '9876543210',
            sync: SYNC_DIRTY,
          })
          .run();
        return success({
          status: 'OK',
          data: { patientlist: [{ uuid: PATIENT_UUID, sync: true }] },
        });
      });

      await periodicSync();

      expect(patientSync(PATIENT_UUID)).toBe(SYNC_CLEAN);
      expect(attributeSync(ATTRIBUTE_UUID)).toBe(SYNC_DIRTY);
    });

    it('logs a failed push call and still pulls', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new ServerError()));

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(logError).toHaveBeenCalled();
      expect(walkPages).toHaveBeenCalledTimes(1);
      expect(patientSync(PATIENT_UUID)).toBe(SYNC_DIRTY);
    });

    it('skips the pull when the push call got no reply', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new NetworkError()));

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(walkPages).not.toHaveBeenCalled();
    });

    it('skips the pull when the push call timed out', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new TimeoutError()));

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(walkPages).not.toHaveBeenCalled();
    });

    it('still sends the photos and pulls when the push call came back 408', async () => {
      insertDirtyPatient(PATIENT_UUID);
      const reply408 = { isAxiosError: true, response: { status: 408, data: {} } };
      sendPush.mockResolvedValue(failure(mapAxiosError(reply408)));

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(pushPhotos).toHaveBeenCalledTimes(1);
      expect(walkPages).toHaveBeenCalledTimes(1);
      expect(patientSync(PATIENT_UUID)).toBe(SYNC_DIRTY);
    });

    it('still pulls when the push call came back unauthorized', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new UnauthorizedError()));

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(walkPages).toHaveBeenCalledTimes(1);
    });

    it('sends the photos between the push and the pull', async () => {
      insertDirtyPatient(PATIENT_UUID);

      await periodicSync();

      expect(order(sendPush, 0)).toBeLessThan(order(pushPhotos, 0));
      expect(order(pushPhotos, 0)).toBeLessThan(order(walkPages, 0));
    });

    it('sends the photos when there was nothing to push', async () => {
      const result = await periodicSync();

      expect(result).toBe(true);
      expect(pushPhotos).toHaveBeenCalledTimes(1);
      expect(walkPages).toHaveBeenCalledTimes(1);
    });

    it('skips the photos as well as the pull when the push call got no reply', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new NetworkError()));

      await periodicSync();

      expect(pushPhotos).not.toHaveBeenCalled();
      expect(walkPages).not.toHaveBeenCalled();
    });

    it('still pulls when a photo did not go up, and says not every part worked', async () => {
      pushPhotos.mockResolvedValue(false);

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(walkPages).toHaveBeenCalledTimes(1);
    });

    it('stops before the pull when the photo driver throws', async () => {
      pushPhotos.mockRejectedValue(new Error('the photo driver broke'));

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(walkPages).not.toHaveBeenCalled();
      expect(logStopped).toHaveBeenCalled();
    });

    it('skips its pull until the first sync has landed', async () => {
      appStateRepo.setPullCursor(PULL_EPOCH, mockDb);

      const result = await periodicSync();

      expect(result).toBe(true);
      expect(pushPhotos).toHaveBeenCalledTimes(1);
      expect(walkPages).not.toHaveBeenCalled();
      expect(download).not.toHaveBeenCalled();
    });

    it('fetches each page through withRetry, with the cursor read once', async () => {
      await periodicSync();

      const fetcher = walkPages.mock.calls[0][0];
      retry.mockClear();
      appStateRepo.setPullCursor('2026-12-02 08:00:00', mockDb);

      const page = await fetcher(2);

      expect(retry).toHaveBeenCalledTimes(1);
      expect(fetchPage).toHaveBeenCalledWith(CURSOR, 2);
      expect(page).toBe(PAGE_RESULT);
    });

    it('stops when a page still fails after its tries', async () => {
      walkPages.mockRejectedValue(new ServerError());

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(logError).toHaveBeenCalled();
    });

    it('stops without pushing or pulling when the location uuid is missing', async () => {
      insertDirtyPatient(PATIENT_UUID);
      readLocation.mockResolvedValue(null);

      const result = await periodicSync();

      expect(result).toBe(false);
      expect(sendPush).not.toHaveBeenCalled();
      expect(walkPages).not.toHaveBeenCalled();
      expect(logStopped).toHaveBeenCalled();
    });
  });

  describe('one sync at a time', () => {
    beforeEach(() => {
      mockDb.insert(appState).values({ id: APP_STATE_ID }).run();
      appStateRepo.setPullCursor(CURSOR, mockDb);
    });

    it('makes a second cycle wait for the running one', async () => {
      const gate = deferred<void>();
      walkPages.mockReturnValue(gate.promise);

      const first = periodicSync();
      await flush();
      const second = periodicSync();
      await flush();

      expect(pushPhotos).toHaveBeenCalledTimes(1);

      gate.resolve();
      await Promise.all([first, second]);

      expect(pushPhotos).toHaveBeenCalledTimes(2);
    });

    it('gives every call made during the wait the one waiting run', async () => {
      const gate = deferred<void>();
      walkPages.mockReturnValue(gate.promise);

      const first = periodicSync();
      await flush();
      const second = periodicSync();
      const third = periodicSync();

      expect(third).toBe(second);

      gate.resolve();
      await Promise.all([first, second, third]);

      expect(pushPhotos).toHaveBeenCalledTimes(2);
    });

    it('lets a call made just as a run ends join the waiting run', async () => {
      const gate = deferred<void>();
      walkPages.mockReturnValue(gate.promise);

      const first = periodicSync();
      await flush();
      const late = first.then(() => periodicSync());
      const second = periodicSync();

      gate.resolve();
      await Promise.all([first, second, late]);

      expect(pushPhotos).toHaveBeenCalledTimes(2);
    });

    it('makes the shared run a first sync when the first sync asked first', async () => {
      const gate = deferred<void>();
      walkPages.mockReturnValue(gate.promise);

      const held = periodicSync();
      await flush();
      const waitingRun = initialSync();
      const joined = periodicSync();

      expect(joined).toBe(waitingRun);

      gate.resolve();
      await Promise.all([held, waitingRun, joined]);

      expect(download).toHaveBeenCalledTimes(1);
      expect(pushPhotos).toHaveBeenCalledTimes(1);
    });

    it('makes the shared run a first sync when the first sync joined last', async () => {
      const gate = deferred<void>();
      walkPages.mockReturnValue(gate.promise);

      const held = periodicSync();
      await flush();
      const waitingRun = periodicSync();
      const joined = initialSync();

      expect(joined).toBe(waitingRun);

      gate.resolve();
      await Promise.all([held, waitingRun, joined]);

      expect(download).toHaveBeenCalledTimes(1);
      expect(pushPhotos).toHaveBeenCalledTimes(1);
    });

    it('never runs a first sync and a cycle at the same time', async () => {
      const gate = deferred<ApiResult<string>>();
      download.mockReturnValue(gate.promise);

      const first = initialSync();
      await flush();
      const cycle = periodicSync();
      await flush();

      expect(pushPhotos).not.toHaveBeenCalled();

      gate.resolve(success(ARCHIVE_PATH));
      await Promise.all([first, cycle]);

      expect(pushPhotos).toHaveBeenCalledTimes(1);
    });

    it('frees the queue after a run that threw', async () => {
      walkPages.mockRejectedValue(new Error('the pull broke'));

      expect(await periodicSync()).toBe(false);

      walkPages.mockResolvedValue(undefined);
      const next = periodicSync();

      // Started at once: the location read is the run's first step.
      expect(readLocation).toHaveBeenCalledTimes(2);
      expect(await next).toBe(true);
      expect(pushPhotos).toHaveBeenCalledTimes(2);
    });
  });

  describe('syncForeground and syncBackground', () => {
    beforeEach(() => {
      mockDb.insert(appState).values({ id: APP_STATE_ID }).run();
      appStateRepo.setPullCursor(CURSOR, mockDb);
    });

    it('runs the cycle and returns nothing', async () => {
      const result = await syncForeground();

      expect(result).toBeUndefined();
      expect(pushPhotos).toHaveBeenCalledTimes(1);
    });

    it('returns nothing even when the run hit a code error', async () => {
      pushPhotos.mockRejectedValue(new Error('the photo driver broke'));

      const result = await syncForeground();

      expect(result).toBeUndefined();
    });

    it('shares one waiting run with a cycle asked for during a run', async () => {
      const gate = deferred<void>();
      walkPages.mockReturnValue(gate.promise);

      const held = periodicSync();
      await flush();
      const foreground = syncForeground();
      const joined = periodicSync();

      gate.resolve();
      await Promise.all([held, foreground, joined]);

      expect(pushPhotos).toHaveBeenCalledTimes(2);
    });

    it('fires and forgets, returning at once', async () => {
      expect(syncBackground()).toBeUndefined();

      await flush();

      expect(pushPhotos).toHaveBeenCalledTimes(1);
    });

    it('rejects nothing when the run hit a code error', async () => {
      pushPhotos.mockRejectedValue(new Error('the photo driver broke'));

      expect(syncBackground()).toBeUndefined();

      await flush();

      expect(logStopped).toHaveBeenCalled();
    });
  });

  describe('pushBeforeReset', () => {
    beforeEach(() => {
      mockDb.insert(appState).values({ id: APP_STATE_ID }).run();
      appStateRepo.setPullCursor(CURSOR, mockDb);
    });

    function insertDirtyPatient(uuid: string): void {
      mockDb
        .insert(patient)
        .values({
          uuid,
          first_name: 'Asha',
          last_name: 'Patil',
          voided: VOIDED_NO,
          sync: SYNC_DIRTY,
        })
        .run();
    }

    const patientSync = (uuid: string) =>
      mockDb.select().from(patient).where(eq(patient.uuid, uuid)).get()?.sync;

    it('sends the photos and never pulls when there is nothing to push', async () => {
      const result = await pushBeforeReset();

      expect(result).toBe(true);
      expect(sendPush).not.toHaveBeenCalled();
      expect(pushPhotos).toHaveBeenCalledTimes(1);
      expect(walkPages).not.toHaveBeenCalled();
      expect(download).not.toHaveBeenCalled();
    });

    it('sends a dirty patient, saves the reply, and still never pulls', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(
        success({ status: 'OK', data: { patientlist: [{ uuid: PATIENT_UUID, sync: true }] } }),
      );

      const result = await pushBeforeReset();

      expect(result).toBe(true);
      expect(patientSync(PATIENT_UUID)).toBe(SYNC_CLEAN);
      expect(walkPages).not.toHaveBeenCalled();
    });

    it('tells its caller once the rows are through, before the photos', async () => {
      const onRowsSent = jest.fn(() => expect(pushPhotos).not.toHaveBeenCalled());

      const result = await pushBeforeReset(onRowsSent);

      expect(result).toBe(true);
      expect(onRowsSent).toHaveBeenCalledTimes(1);
      expect(pushPhotos).toHaveBeenCalledTimes(1);
    });

    it('never tells its caller when the push call failed', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new ServerError()));
      const onRowsSent = jest.fn();

      await pushBeforeReset(onRowsSent);

      expect(onRowsSent).not.toHaveBeenCalled();
    });

    it('stops before the photos when the push call got no reply', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new NetworkError()));

      const result = await pushBeforeReset();

      expect(result).toBe(false);
      expect(pushPhotos).not.toHaveBeenCalled();
    });

    it('stops before the photos when the push call failed on the server', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(failure(new ServerError()));

      const result = await pushBeforeReset();

      expect(result).toBe(false);
      expect(pushPhotos).not.toHaveBeenCalled();
    });

    it('says no when a photo did not go up after a good push', async () => {
      insertDirtyPatient(PATIENT_UUID);
      sendPush.mockResolvedValue(
        success({ status: 'OK', data: { patientlist: [{ uuid: PATIENT_UUID, sync: true }] } }),
      );
      pushPhotos.mockResolvedValue(false);

      const result = await pushBeforeReset();

      expect(result).toBe(false);
      expect(sendPush).toHaveBeenCalledTimes(1);
      expect(pushPhotos).toHaveBeenCalledTimes(1);
    });

    it('stops and logs when the location uuid is missing', async () => {
      insertDirtyPatient(PATIENT_UUID);
      readLocation.mockResolvedValue(null);

      const result = await pushBeforeReset();

      expect(result).toBe(false);
      expect(logStopped).toHaveBeenCalled();
    });

    it('waits for a running cycle before it pushes', async () => {
      insertDirtyPatient(PATIENT_UUID);
      const gate = deferred<void>();
      walkPages.mockReturnValue(gate.promise);

      const held = periodicSync();
      await flush();

      expect(sendPush).toHaveBeenCalledTimes(1);

      const reset = pushBeforeReset();
      await flush();

      expect(sendPush).toHaveBeenCalledTimes(1);

      gate.resolve();
      await Promise.all([held, reset]);

      expect(sendPush).toHaveBeenCalledTimes(2);
    });

    it('makes a cycle asked for during it wait for it', async () => {
      const gate = deferred<boolean>();
      pushPhotos.mockReturnValueOnce(gate.promise);

      const reset = pushBeforeReset();
      await flush();

      const cycle = periodicSync();
      await flush();

      expect(pushPhotos).toHaveBeenCalledTimes(1);

      gate.resolve(true);
      await Promise.all([reset, cycle]);

      expect(pushPhotos).toHaveBeenCalledTimes(2);
    });

    it('waits again for a cycle queued while it was waiting', async () => {
      insertDirtyPatient(PATIENT_UUID);
      const first = deferred<void>();
      const second = deferred<void>();
      walkPages.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

      const held = periodicSync();
      await flush();
      const reset = pushBeforeReset();
      const queued = periodicSync();

      first.resolve();
      await flush();

      expect(sendPush).toHaveBeenCalledTimes(2);

      second.resolve();
      await Promise.all([held, reset, queued]);

      expect(sendPush).toHaveBeenCalledTimes(3);
    });
  });

  describe('hasPendingPush', () => {
    it('says no when no row and no photo waits', async () => {
      await expect(hasPendingPush()).resolves.toBe(false);
      expect(sendPush).not.toHaveBeenCalled();
    });

    it('says yes when a patient waits to be sent', async () => {
      mockDb
        .insert(patient)
        .values({
          uuid: PATIENT_UUID,
          first_name: 'Asha',
          last_name: 'Patil',
          voided: VOIDED_NO,
          sync: SYNC_DIRTY,
        })
        .run();

      await expect(hasPendingPush()).resolves.toBe(true);
    });

    it('says yes when only a profile photo waits', async () => {
      imageRepo.upsertProfileImage(
        { patientUuid: PATIENT_UUID, imagePath: 'file:///p.jpg' },
        mockDb,
      );

      await expect(hasPendingPush()).resolves.toBe(true);
    });

    // Then the push runs, fails and says so: Sync Failed, never No Pending Data.
    it('says yes when the location uuid is missing', async () => {
      readLocation.mockResolvedValue(null);

      await expect(hasPendingPush()).resolves.toBe(true);
    });
  });
});
