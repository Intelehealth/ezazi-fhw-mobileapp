import type { ApiError } from '@ezazi/api-client';

import { logApiError } from '@/core/api/errors/logApiError';
import { pullData, pushData } from '@/core/api/sync.api';
import { deleteArchive, downloadPullArchive } from '@/core/api/syncArchive.api';
import { getDb } from '@/core/db';
import { appStateRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { logger } from '@/core/utils/logger';

import { buildPushData, isEmpty } from './buildPushData';
import { patientProfileImagesPush } from './imagesPushDao';
import { pullAllPages } from './pullAllPages';
import { readPullArchive } from './readPullArchive';
import { withRetry } from './retry';
import { savePushResponse } from './savePushResponse';

/**
 * The legacy SyncUtils.java. Every failure is logged and returned, never thrown
 * (Arpan, 2026-12-11): the rows stay for the next sync.
 */

let running: Promise<boolean> | null = null;
let waiting: Promise<boolean> | null = null;
let waitingFirstSync = false;

export function initialSync(): Promise<boolean> {
  return enqueue(true);
}

export function periodicSync(): Promise<boolean> {
  return enqueue(false);
}

/** The user asked for a sync. Silent: it never rejects and returns nothing (Q12). */
export async function syncForeground(): Promise<void> {
  await periodicSync();
}

/** Fire and forget, for logout. Returns at once; the run never rejects. */
export function syncBackground(): void {
  void periodicSync();
}

/**
 * Reset app: rows, then photos, no pull. Waits for any running or waiting sync,
 * then runs alone. True when the push and every photo upload went through.
 */
export async function pushBeforeReset(): Promise<boolean> {
  while (running !== null || waiting !== null) await (waiting ?? running);
  running = sendForReset().finally(() => {
    running = null;
  });
  return running;
}

async function sendForReset(): Promise<boolean> {
  try {
    const db = getDb();
    const pushed = await push(db);
    if (pushed === 'failed' || pushed === 'unreached') return false;
    return await patientProfileImagesPush(db);
  } catch (error) {
    logStop('reset push', error);
    return false;
  }
}

/** A call during a run waits for it. Calls during that wait share one run (D13). */
function enqueue(firstSync: boolean): Promise<boolean> {
  if (waiting !== null) {
    waitingFirstSync ||= firstSync; // a first sync must land; cycle rows wait
    return waiting;
  }
  if (running === null) return start(firstSync);
  waitingFirstSync = firstSync;
  waiting = running.then(() => {
    waiting = null;
    return start(waitingFirstSync);
  });
  return waiting;
}

function start(firstSync: boolean): Promise<boolean> {
  running = (firstSync ? runFirstSync() : runCycle()).finally(() => {
    running = null;
  });
  return running;
}

async function runFirstSync(): Promise<boolean> {
  try {
    const db = getDb();
    deleteArchive(); // a zip left by an earlier run is never read
    const result = await downloadPullArchive(appStateRepo.getPullCursor(db));
    if (!result.ok) throw result.error;
    await readPullArchive(result.data, db); // writes the cursor last
    deleteArchive();
    return true;
  } catch (error) {
    logStop('first sync', error);
    return false;
  }
}

async function runCycle(): Promise<boolean> {
  try {
    const db = getDb();
    const pushed = await push(db);
    if (pushed === 'unreached') return false; // no reply: skip the photos and the pull
    const photosSent = await patientProfileImagesPush(db); // push, then photos, then pull (D16)
    if (!appStateRepo.hasNeverPulled(db)) await pullPages(db); // only the first sync takes the zip
    return pushed !== 'failed' && photosSent; // the legacy's "every part worked"
  } catch (error) {
    logStop('cycle', error);
    return false;
  }
}

type PushOutcome = 'nothing' | 'sent' | 'failed' | 'unreached';

async function push(db: DbHandle): Promise<PushOutcome> {
  const locationUuid = await secureStorage.get('locationUuid');
  if (!locationUuid) throw new Error('no location uuid in secure storage');
  // Built once, outside the retry, so the reply answers exactly this body.
  const request = buildPushData(locationUuid, db);
  if (isEmpty(request)) return 'nothing'; // nothing to send: skip the call; the pull still runs
  const result = await withRetry(() => pushData(request));
  if (!result.ok) {
    logApiError('sync: push', result.error);
    const { kind, status } = result.error;
    const noReply = status === undefined && (kind === 'network' || kind === 'timeout');
    return noReply ? 'unreached' : 'failed'; // a 408 is a reply: the pull still runs
  }
  savePushResponse(result.data, request, db);
  return 'sent';
}

async function pullPages(db: DbHandle): Promise<void> {
  const cursor = appStateRepo.getPullCursor(db); // read once: it moves only on the last page
  await pullAllPages((pageNo) => withRetry(() => pullData(cursor, pageNo)), db);
}

/** Log only (D11). A failed call is expected; anything else is a code error. */
function logStop(step: string, error: unknown): void {
  if (isApiError(error)) logApiError(`sync: ${step}`, error);
  else logger.error(`[sync] ${step} stopped`, error);
}

// Test `kind`, not instanceof: packages/api-client/src/errors/ApiError.ts:1-4.
function isApiError(error: unknown): error is ApiError {
  return error instanceof Error && 'kind' in error;
}
