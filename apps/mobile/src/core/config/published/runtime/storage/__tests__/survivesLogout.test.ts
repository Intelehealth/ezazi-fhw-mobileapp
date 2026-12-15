import { deleteDatabaseAsync } from 'expo-sqlite';

import { teardownDb } from '@/core/db/teardown';

import { CONFIG_DATABASE_NAME } from '../configDb';

jest.mock('@/core/utils/logger', () => ({ logger: { warn: jest.fn(), debug: jest.fn(), error: jest.fn(), info: jest.fn() } }));
jest.mock('expo-sqlite', () => ({ openDatabaseSync: jest.fn(), deleteDatabaseAsync: jest.fn(() => Promise.resolve()) }));

describe('config.db at logout', () => {
  it('is kept: logout deletes only the clinical database, which is a different file', async () => {
    await teardownDb();
    const deleted = (deleteDatabaseAsync as jest.Mock).mock.calls.map(([name]) => name);
    expect(deleted).toHaveLength(1);
    expect(deleted).not.toContain(CONFIG_DATABASE_NAME);
  });
});
