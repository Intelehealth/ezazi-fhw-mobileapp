import { deleteDatabaseAsync, openDatabaseSync } from 'expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import { CONFIG_DATABASE_NAME, classifyOpenError, deleteConfigDb, ensureConfigDb, resetConfigDbForTests } from '../configDb';

jest.mock('@/core/utils/logger', () => ({ logger: { warn: jest.fn(), debug: jest.fn(), error: jest.fn(), info: jest.fn() } }));
jest.mock('expo-sqlite', () => ({ openDatabaseSync: jest.fn(), deleteDatabaseAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('drizzle-orm/expo-sqlite', () => ({ drizzle: jest.fn(() => ({ orm: true })) }));
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ migrate: jest.fn(() => Promise.resolve()) }));

const openMock = openDatabaseSync as jest.Mock;
const deleteMock = deleteDatabaseAsync as jest.Mock;
const migrateMock = migrate as jest.Mock;

const fakeHandle = () => ({ execSync: jest.fn(), closeAsync: jest.fn(() => Promise.resolve()) });

beforeEach(() => {
  resetConfigDbForTests();
  jest.clearAllMocks();
  openMock.mockImplementation(fakeHandle);
  migrateMock.mockResolvedValue(undefined);
});

describe('classifyOpenError', () => {
  it('tells transient, corrupt and other failures apart', () => {
    for (const message of [
      'database is locked',
      'database table is locked',
      'SQLITE_BUSY: database is busy',
      'disk I/O error',
      'SQLITE_IOERR',
      'database or disk is full',
      'unable to open database file',
      'attempt to write a readonly database',
      'out of memory',
    ]) {
      expect(classifyOpenError(new Error(message))).toBe('transient');
    }
    expect(classifyOpenError(new Error('file is not a database'))).toBe('corrupt');
    expect(classifyOpenError(new Error('database disk image is malformed'))).toBe('corrupt');
    expect(classifyOpenError(new Error('no such table: x'))).toBe('other');
  });
});

describe('ensureConfigDb', () => {
  it('opens config.db once, sets a busy timeout and runs its migrations', async () => {
    const [first, second] = await Promise.all([ensureConfigDb(), ensureConfigDb()]);
    expect(first).toEqual({ orm: true });
    expect(second).toBe(first);
    expect(openMock).toHaveBeenCalledTimes(1);
    expect(openMock).toHaveBeenCalledWith(CONFIG_DATABASE_NAME);
    expect(openMock.mock.results[0].value.execSync).toHaveBeenCalledWith(expect.stringMatching(/^PRAGMA busy_timeout/));
    expect(migrateMock).toHaveBeenCalledTimes(1);
  });

  it('deletes and recreates a corrupt file once, then works', async () => {
    openMock.mockImplementationOnce(() => {
      throw new Error('file is not a database');
    });
    expect(await ensureConfigDb()).toEqual({ orm: true });
    expect(deleteMock).toHaveBeenCalledWith(CONFIG_DATABASE_NAME);
    expect(openMock).toHaveBeenCalledTimes(2);
  });

  it('deletes and recreates after a failed migration, closing the handle first', async () => {
    migrateMock.mockRejectedValueOnce(new Error('near "TABLE": syntax error'));
    expect(await ensureConfigDb()).toEqual({ orm: true });
    expect(openMock.mock.results[0].value.closeAsync).toHaveBeenCalled();
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });

  it('never deletes on a busy file: returns null and tries again on the next call', async () => {
    migrateMock.mockRejectedValueOnce(new Error('database is locked'));
    expect(await ensureConfigDb()).toBeNull();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(await ensureConfigDb()).toEqual({ orm: true });
  });

  it.each(['disk I/O error', 'database or disk is full', 'unable to open database file', 'attempt to write a readonly database'])(
    'never deletes on "%s" (not the file\'s fault), opening or migrating',
    async (message) => {
      openMock.mockImplementationOnce(() => {
        throw new Error(message);
      });
      expect(await ensureConfigDb()).toBeNull();
      migrateMock.mockRejectedValueOnce(new Error(message));
      expect(await ensureConfigDb()).toBeNull();
      expect(deleteMock).not.toHaveBeenCalled();
    },
  );

  it('deletes at most once per run, then gives up and returns null', async () => {
    openMock.mockImplementation(() => {
      throw new Error('database disk image is malformed');
    });
    expect(await ensureConfigDb()).toBeNull();
    expect(await ensureConfigDb()).toBeNull();
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });
});

describe('deleteConfigDb', () => {
  it('closes the open file, deletes it through expo-sqlite, and opens a fresh one next time', async () => {
    await ensureConfigDb();
    const handle = openMock.mock.results[0].value;
    await deleteConfigDb();
    expect(handle.closeAsync).toHaveBeenCalled();
    expect(deleteMock).toHaveBeenCalledWith(CONFIG_DATABASE_NAME);
    await ensureConfigDb();
    expect(openMock).toHaveBeenCalledTimes(2);
  });
});
