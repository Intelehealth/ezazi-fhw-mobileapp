import { configDocument } from '../schema';
import {
  MAX_STORED_BYTES,
  deleteConfigDocument,
  readConfigDocument,
  writeConfigDocument,
  type StoredConfig,
} from '../configDocumentStore';
import { createConfigTestDb, type ConfigTestDb } from './helpers/configTestDb';

jest.mock('@/core/utils/logger', () => ({ logger: { warn: jest.fn(), debug: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const stored = (configVersion: number, doc: unknown = { schemaVersion: 1, configVersion }): StoredConfig => ({
  profileId: 'default',
  sourceUrl: 'https://config.example.test',
  schemaVersion: 1,
  configVersion,
  fetchedAt: 1_800_000_000_000,
  doc,
});

let test: ConfigTestDb;

beforeEach(async () => {
  test = await createConfigTestDb();
});
afterEach(() => test.close());

describe('the config.db migrations', () => {
  it('create the config_document table and nothing from the clinical store', () => {
    const tables = test.client.exec("SELECT name FROM sqlite_master WHERE type = 'table'")[0].values.flat();
    expect(tables).toContain('config_document');
    expect(tables.filter((name) => String(name).startsWith('tbl_'))).toEqual([]);
  });
});

describe('writeConfigDocument / readConfigDocument', () => {
  it('stores the document and reads the same values back', async () => {
    const doc = { schemaVersion: 1, configVersion: 3, label: { ne: 'स्थान' } };
    expect(await writeConfigDocument(test.db, stored(3, doc))).toBe(true);
    expect(await readConfigDocument(test.db)).toEqual(stored(3, doc));
  });

  it('replaces the row in place: one row per scope', async () => {
    await writeConfigDocument(test.db, stored(3));
    await writeConfigDocument(test.db, stored(4));
    expect(test.db.select().from(configDocument).all()).toHaveLength(1);
    expect((await readConfigDocument(test.db))?.configVersion).toBe(4);
  });

  it('records the UTF-8 length and sha256 of the stored text', async () => {
    await writeConfigDocument(test.db, stored(3, { a: 'स' }));
    const row = test.db.select().from(configDocument).get()!;
    expect(row.byteLength).toBe(new TextEncoder().encode(row.doc).length);
    expect(row.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('refuses a document over MAX_STORED_BYTES and keeps the old one', async () => {
    await writeConfigDocument(test.db, stored(3));
    const huge = { schemaVersion: 1, configVersion: 9, pad: 'x'.repeat(MAX_STORED_BYTES) };
    expect(await writeConfigDocument(test.db, stored(9, huge))).toBe(false);
    expect((await readConfigDocument(test.db))?.configVersion).toBe(3);
  });

  it('finds nothing when nothing was stored', async () => {
    expect(await readConfigDocument(test.db)).toBeNull();
  });

  it('removes a row whose text changed after it was saved, and finds nothing', async () => {
    await writeConfigDocument(test.db, stored(3, { schemaVersion: 1, configVersion: 3, max: 120 }));
    test.client.run("UPDATE config_document SET doc = replace(doc, '120', '190')");
    expect(await readConfigDocument(test.db)).toBeNull();
    expect(test.db.select().from(configDocument).all()).toEqual([]);
  });

  it('removes a row whose text is not JSON', async () => {
    await writeConfigDocument(test.db, stored(3));
    test.client.run("UPDATE config_document SET doc = '{not json', byte_length = 9, sha256 = 'x'");
    expect(await readConfigDocument(test.db)).toBeNull();
    expect(test.db.select().from(configDocument).all()).toEqual([]);
  });
});

describe('deleteConfigDocument', () => {
  it('removes the stored document', async () => {
    await writeConfigDocument(test.db, stored(3));
    deleteConfigDocument(test.db);
    expect(await readConfigDocument(test.db)).toBeNull();
  });
});
