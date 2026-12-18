import { failure, NetworkError, success } from '@ezazi/api-client';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { APP_STATE_ID } from '@/core/db/init';
import { getPullCursor, PULL_EPOCH } from '@/core/db/repositories/appState';
import { appState, patient } from '@/core/db/schema';
import type { DbHandle } from '@/core/db/tx';
import type { PullData } from '@/core/sync/models/pull/pullDto';

import { pullAllPages, type FetchPullPage } from '../pullAllPages';

/**
 * Walking the pages. What matters is that every page is saved, that the cursor
 * moves only on the last one, and that a server fault stops the walk with the
 * pages so far still in the database.
 */

const CURSOR = '2026-12-07 10:00:00';
const PATIENT_UUIDS = [
  '2b3c4d5e-0000-4000-8000-000000000001',
  '2b3c4d5e-0000-4000-8000-000000000002',
  '2b3c4d5e-0000-4000-8000-000000000003',
];

/** One page, carrying one patient so each page's rows can be told apart. */
function page(index: number, pageNo?: number): PullData {
  const body: PullData = {
    pullexecutedtime: CURSOR,
    patientlist: [
      { uuid: PATIENT_UUIDS[index], firstname: 'Asha', lastname: 'Devi', dead: 0, voided: 0 },
    ],
  };
  return pageNo === undefined ? body : { ...body, pageNo };
}

describe('pullAllPages', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    // `ensureSchema` seeds this row on a device; the test harness does not.
    db.insert(appState).values({ id: APP_STATE_ID }).run();
  });

  afterEach(() => {
    ctx.close();
  });

  const patients = () => db.select().from(patient).all().length;

  it('asks for page 0 and stops when the server says -1', async () => {
    const fetchPage: jest.MockedFunction<FetchPullPage> = jest
      .fn()
      .mockResolvedValue(success(page(0, -1)));

    await pullAllPages(fetchPage, db);

    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(0);
    expect(patients()).toBe(1);
    expect(getPullCursor(db)).toBe(CURSOR);
  });

  it('treats a reply with no pageNo as the last page', async () => {
    const fetchPage: jest.MockedFunction<FetchPullPage> = jest
      .fn()
      .mockResolvedValue(success(page(0)));

    await pullAllPages(fetchPage, db);

    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(getPullCursor(db)).toBe(CURSOR);
  });

  it('walks three pages and moves the cursor only after the last', async () => {
    const seenCursors: string[] = [];
    const pages = [page(0, 1), page(1, 2), page(2, -1)];
    const fetchPage: jest.MockedFunction<FetchPullPage> = jest.fn((pageNo: number) => {
      seenCursors.push(getPullCursor(db));
      return Promise.resolve(success(pages[pageNo]));
    });

    await pullAllPages(fetchPage, db);

    expect(fetchPage.mock.calls.map(([pageNo]) => pageNo)).toEqual([0, 1, 2]);
    expect(seenCursors).toEqual([PULL_EPOCH, PULL_EPOCH, PULL_EPOCH]);
    expect(patients()).toBe(3);
    expect(getPullCursor(db)).toBe(CURSOR);
  });

  it('refuses a next page that does not move forward', async () => {
    const pages = [page(0, 1), page(1, 1)];
    const fetchPage: jest.MockedFunction<FetchPullPage> = jest.fn((pageNo: number) =>
      Promise.resolve(success(pages[pageNo])),
    );

    await expect(pullAllPages(fetchPage, db)).rejects.toThrow(/pointed back/);

    expect(patients()).toBe(2);
    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('throws the failure a page came back with and keeps the pages before it', async () => {
    const offline = new NetworkError();
    const fetchPage: jest.MockedFunction<FetchPullPage> = jest.fn((pageNo: number) =>
      Promise.resolve(pageNo === 0 ? success(page(0, 1)) : failure(offline)),
    );

    await expect(pullAllPages(fetchPage, db)).rejects.toBe(offline);

    expect(patients()).toBe(1);
    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('leaves the cursor alone when the last page carries no pullexecutedtime', async () => {
    const last: PullData = { ...page(0, -1), pullexecutedtime: undefined };
    const fetchPage: jest.MockedFunction<FetchPullPage> = jest
      .fn()
      .mockResolvedValue(success(last));

    await pullAllPages(fetchPage, db);

    expect(patients()).toBe(1);
    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });
});
