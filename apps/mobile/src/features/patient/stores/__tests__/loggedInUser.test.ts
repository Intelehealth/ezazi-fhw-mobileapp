import { createElement } from 'react';
import { render } from '@testing-library/react-native';
import { getDb } from '@/core/db';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { userCredentialsRepo } from '@/core/db/repositories';
import { useAuthStore } from '@/core/session/auth.store';
import { logger } from '@/core/utils/logger';
import { useLoggedInUserUuid } from '../loggedInUser';

// expo-sqlite cannot load under Node: the hook reads the sql.js database instead.
jest.mock('@/core/db', () => ({ getDb: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const USER_UUID = '5c2e8a71-4b0d-4f9a-b3e6-1d7f0a9c2e48';
const PROVIDER_UUID = '0b7d2c4e-5a19-4f63-8e2d-7c1a9b3f6e05';
/** The nurse who logged in before, whose row can still be in the table. */
const LAST_NURSE_PROVIDER_UUID = '9e4a6f1d-2c83-4b57-a0e9-3d5b8c7f1a24';

let ctx: TestDb;
let seen: (string | null)[] = [];

function Probe() {
  seen.push(useLoggedInUserUuid());
  return null;
}

function saveUser(creatorUuid: string, providerUuid = PROVIDER_UUID) {
  userCredentialsRepo.replaceCurrentUser(
    {
      username: 'nurse1',
      password: 'salted-hash',
      creator_uuid_cred: creatorUuid,
      chwname: 'Nurse One',
      provider_uuid_cred: providerUuid,
    },
    ctx.db,
  );
}

describe('useLoggedInUserUuid', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    ctx = await createTestDb();
    mockGetDb.mockReturnValue(ctx.db as unknown as ReturnType<typeof getDb>);
    useAuthStore.setState({ userUuid: PROVIDER_UUID });
    seen = [];
  });

  afterEach(() => ctx.close());

  it("gives the logged-in user's OpenMRS user uuid, not the provider uuid", () => {
    saveUser(USER_UUID);
    render(createElement(Probe));

    expect(seen[0]).toBe(USER_UUID);
  });

  it("gives null for the last nurse's row, still in the table before login's row moves in", () => {
    saveUser(USER_UUID, LAST_NURSE_PROVIDER_UUID);
    render(createElement(Probe));

    expect(seen[0]).toBeNull();
  });

  it('matches her row without minding case', () => {
    saveUser(USER_UUID, PROVIDER_UUID.toUpperCase());
    render(createElement(Probe));

    expect(seen[0]).toBe(USER_UUID);
  });

  it('gives null when nobody is logged in', () => {
    saveUser(USER_UUID);
    useAuthStore.setState({ userUuid: null });
    render(createElement(Probe));

    expect(seen[0]).toBeNull();
  });

  it('gives null when nobody is stored', () => {
    render(createElement(Probe));

    expect(seen[0]).toBeNull();
  });

  it('gives null for an empty uuid', () => {
    saveUser('');
    render(createElement(Probe));

    expect(seen[0]).toBeNull();
  });

  it('gives null on a failed read, and logs the error only', () => {
    const failure = new Error('database is locked');
    mockGetDb.mockImplementation(() => {
      throw failure;
    });
    render(createElement(Probe));

    expect(seen[0]).toBeNull();
    expect(logger.error).toHaveBeenCalledWith('[LoggedInUser] Read failed', failure);
  });

  it('reads once, not on every render', () => {
    saveUser(USER_UUID);
    const { rerender } = render(createElement(Probe));
    rerender(createElement(Probe));

    expect(seen).toEqual([USER_UUID, USER_UUID]);
    expect(mockGetDb).toHaveBeenCalledTimes(1);
  });
});
