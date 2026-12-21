import { strToU8, zipSync } from 'fflate';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { APP_STATE_ID } from '@/core/db/init';
import { getPullCursor, PULL_EPOCH } from '@/core/db/repositories/appState';
import { appState, location, obs, patient, provider } from '@/core/db/schema';
import { SYNC_CLEAN, VOIDED_YES } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';

import { ARCHIVE_CHUNK_BYTES, readPullArchive } from '../readPullArchive';

/**
 * The first-sync zip. What matters is that a reply that is not a zip is refused
 * before anything is read out of it, that each list entry routes onto its table
 * by filename, and that an entry bigger than one read still arrives whole.
 */

let mockBytes: Uint8Array = new Uint8Array(0);
let mockReads = 0;
let mockClosed = 0;

jest.mock('@/core/services/files/chunkReader', () => ({
  openChunkReader: () => {
    let offset = 0;
    return {
      read(length: number) {
        mockReads += 1;
        const slice = mockBytes.subarray(offset, offset + length);
        offset += slice.length;
        return slice;
      },
      close() {
        mockClosed += 1;
      },
    };
  },
}));

const PATH = 'file:///document/sync/archive.zip';
const CURSOR = '2026-11-11 06:37:48';

const LOCATION_UUID = '708192a3-0000-4000-8000-000000000001';
const PROVIDER_UUID = '6f708192-0000-4000-8000-000000000001';
const PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000001';
const ENCOUNTER_UUID = '4d5e6f70-0000-4000-8000-000000000001';
const CONCEPT_UUID = '5e6f7081-0000-4000-8000-0000000000a1';
const OBS_UUID = '5e6f7081-0000-4000-8000-000000000001';
const VOIDED_OBS_UUID = '5e6f7081-0000-4000-8000-000000000002';

/** The real entry order, measured from the 2026-11-11 archive. Contents are not. */
const ENTRY_ORDER = [
  'patientlist.json',
  'patientAttributesList.json',
  'visitlist.json',
  'visitAttributeList.json',
  'encounterlist.json',
  'obslist.json',
  'locationlist.json',
  'patientAttributeTypeListMaster.json',
  'visitAttributeTypeList.json',
  'providerlist.json',
  'providerAttributeTypeList.json',
  'providerAttributeList.json',
  'conceptAttributeTypeList.json',
  'conceptAttributeList.json',
  'pullexecutedtime.json',
];

/** Built in memory: no .zip is ever written to disk or committed (Q17). */
function buildArchive(overrides: Record<string, unknown> = {}, omit?: string): Uint8Array {
  const files: Record<string, Uint8Array> = {};

  for (const name of ENTRY_ORDER) {
    if (name === omit) continue;
    const fallback: unknown = name === 'pullexecutedtime.json' ? CURSOR : [];
    const value = name in overrides ? overrides[name] : fallback;
    files[name] = strToU8(JSON.stringify(value));
  }

  return zipSync(files, { level: 6 });
}

/** Like `buildArchive`, but puts raw bytes into one entry so it can be broken. */
function buildArchiveWithRaw(
  name: string,
  raw: string,
  overrides: Record<string, unknown> = {},
): Uint8Array {
  const files: Record<string, Uint8Array> = {};

  for (const entry of ENTRY_ORDER) {
    const fallback: unknown = entry === 'pullexecutedtime.json' ? CURSOR : [];
    const value = entry in overrides ? overrides[entry] : fallback;
    files[entry] = entry === name ? strToU8(raw) : strToU8(JSON.stringify(value));
  }

  return zipSync(files, { level: 6 });
}

/** xorshift32, base36. Deterministic, and compresses poorly enough to be useful. */
function noise(seed: number): string {
  let value = seed + 1;
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    value ^= value << 13;
    value >>>= 0;
    value ^= value >> 17;
    value ^= value << 5;
    value >>>= 0;
    out += value.toString(36).padStart(7, '0');
  }
  return out;
}

interface LocationRow {
  locationuuid: string;
  name: string;
}

/**
 * Grows against the ZIPPED size, not the row count — how well the fixture
 * compresses is not something a test should have to predict.
 */
function archiveSpanningReads(): { bytes: Uint8Array; rows: LocationRow[] } {
  const rows: LocationRow[] = [];
  let bytes = buildArchive({ 'locationlist.json': rows });

  while (bytes.length < ARCHIVE_CHUNK_BYTES + 8 * 1024) {
    const target = Math.max(800, Math.round(rows.length * 1.5));
    while (rows.length < target) {
      rows.push({ locationuuid: `loc-${String(rows.length)}`, name: noise(rows.length) });
    }
    bytes = buildArchive({ 'locationlist.json': rows });
  }

  return { bytes, rows };
}

describe('readPullArchive', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    // `ensureSchema` seeds this row on a device; the test harness does not.
    db.insert(appState).values({ id: APP_STATE_ID }).run();
    mockReads = 0;
    mockClosed = 0;
  });

  afterEach(() => {
    ctx.close();
  });

  it('refuses a reply that is not a zip, and still releases the file', async () => {
    mockBytes = strToU8('<html>504 Gateway Timeout</html>');

    await expect(readPullArchive(PATH, db)).rejects.toThrow(/not a zip/);

    expect(mockClosed).toBe(1);
  });

  it('refuses an empty file the same way', async () => {
    mockBytes = new Uint8Array(0);

    await expect(readPullArchive(PATH, db)).rejects.toThrow(/not a zip/);

    expect(mockClosed).toBe(1);
  });

  it('walks every entry of the archive and releases the file', async () => {
    mockBytes = buildArchive();

    await readPullArchive(PATH, db);

    expect(mockClosed).toBe(1);
  });

  it('routes each list entry onto its table by filename', async () => {
    mockBytes = buildArchive({
      'locationlist.json': [{ locationuuid: LOCATION_UUID, name: 'PHC', retired: 0 }],
      'providerlist.json': [
        { uuid: PROVIDER_UUID, given_name: 'Rita', family_name: 'Rao', voided: 0 },
      ],
      'patientlist.json': [
        { uuid: PATIENT_UUID, firstname: 'Asha', lastname: 'Devi', dead: 0, voided: 0 },
      ],
    });

    await readPullArchive(PATH, db);

    expect(db.select().from(location).all()).toHaveLength(1);
    expect(db.select().from(provider).all()).toHaveLength(1);
    expect(db.select().from(patient).all()).toHaveLength(1);
    expect(db.select().from(patient).get()).toMatchObject({ sync: SYNC_CLEAN });
    expect(db.select().from(provider).get()).toMatchObject({ sync: SYNC_CLEAN });
    expect(db.select().from(location).get()).toMatchObject({ sync: SYNC_CLEAN });
  });

  it('drains the entries we model no table for', async () => {
    mockBytes = buildArchive({
      'visitAttributeTypeList.json': [{ uuid: 'type-1' }],
      'conceptAttributeList.json': [{ uuid: 'concept-1' }],
    });

    await readPullArchive(PATH, db);

    expect(db.select().from(location).all()).toHaveLength(0);
    expect(db.select().from(patient).all()).toHaveLength(0);
  });

  it('carries an entry that spans more than one batch and more than one read', async () => {
    const { bytes, rows } = archiveSpanningReads();
    mockBytes = bytes;

    await readPullArchive(PATH, db);

    // Guards the fixture itself: compression must not shrink it back to one read.
    expect(mockBytes.length).toBeGreaterThan(ARCHIVE_CHUNK_BYTES);
    expect(mockReads).toBeGreaterThan(2);
    expect(rows.length).toBeGreaterThan(500);
    expect(db.select().from(location).all()).toHaveLength(rows.length);
  }, 30_000);

  it('names the broken entry and keeps the entries that came before it', async () => {
    mockBytes = buildArchiveWithRaw('obslist.json', '[{"uuid":', {
      'patientlist.json': [
        { uuid: PATIENT_UUID, firstname: 'Asha', lastname: 'Devi', dead: 0, voided: 0 },
      ],
    });

    await expect(readPullArchive(PATH, db)).rejects.toThrow(/obslist\.json/);

    expect(db.select().from(patient).all()).toHaveLength(1);
    expect(db.select().from(obs).all()).toHaveLength(0);
    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('commits the cursor the archive carried', async () => {
    mockBytes = buildArchive();

    await readPullArchive(PATH, db);

    expect(getPullCursor(db)).toBe(CURSOR);
  });

  it('refuses an archive with no pullexecutedtime.json, after the rows landed', async () => {
    mockBytes = buildArchive(
      { 'locationlist.json': [{ locationuuid: LOCATION_UUID, name: 'PHC', retired: 0 }] },
      'pullexecutedtime.json',
    );

    await expect(readPullArchive(PATH, db)).rejects.toThrow(/pullexecutedtime\.json/);

    expect(db.select().from(location).all()).toHaveLength(1);
    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('refuses a pullexecutedtime.json that is empty', async () => {
    mockBytes = buildArchive({ 'pullexecutedtime.json': '' });

    await expect(readPullArchive(PATH, db)).rejects.toThrow(/pullexecutedtime\.json/);

    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('refuses a pullexecutedtime.json that is not a time', async () => {
    mockBytes = buildArchive({ 'pullexecutedtime.json': 42 });

    await expect(readPullArchive(PATH, db)).rejects.toThrow(/pullexecutedtime\.json/);

    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('skips a voided obs, because every batch of the zip is still the first sync', async () => {
    const live = {
      uuid: OBS_UUID,
      encounteruuid: ENCOUNTER_UUID,
      conceptuuid: CONCEPT_UUID,
      value: '120',
      creator: 2404,
      obsDatetime: '2026-12-01 10:30:00',
      voided: 0,
    };
    mockBytes = buildArchive({
      'obslist.json': [live, { ...live, uuid: VOIDED_OBS_UUID, voided: VOIDED_YES }],
    });

    await readPullArchive(PATH, db);

    expect(db.select().from(obs).all()).toHaveLength(1);
    expect(db.select().from(obs).get()).toMatchObject({ uuid: OBS_UUID });
    expect(getPullCursor(db)).toBe(CURSOR);
  });
});
