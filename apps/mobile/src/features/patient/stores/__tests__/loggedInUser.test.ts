import { createElement } from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { logger } from '@/core/utils/logger';
import { useLoggedInUserUuid } from '../loggedInUser';

jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockRead = readWriterIdentity as jest.MockedFunction<typeof readWriterIdentity>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const USER_UUID = '5c2e8a71-4b0d-4f9a-b3e6-1d7f0a9c2e48';
const PROVIDER_UUID = '0b7d2c4e-5a19-4f63-8e2d-7c1a9b3f6e05';

let seen: (string | null | undefined)[] = [];

function Probe() {
  seen.push(useLoggedInUserUuid());
  return null;
}

/**
 * The nurse's uuid comes from the keystore, not `tbl_user_credentials` (D-C3,
 * 2026-12-18). The two cases the old test had for a stale row — the last nurse's
 * row, and matching her provider uuid without minding case — are gone with it:
 * the keystore is written at login and cleared at logout, so it cannot go stale.
 */
describe('useLoggedInUserUuid', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seen = [];
  });

  it('is undefined until the keystore answers, so a screen can wait', () => {
    mockRead.mockReturnValue(new Promise(() => {}));
    render(createElement(Probe));

    expect(seen[0]).toBeUndefined();
  });

  it("gives the logged-in nurse's OpenMRS user uuid, not the provider uuid", async () => {
    mockRead.mockResolvedValue({ providerUuid: PROVIDER_UUID, creatorUuid: USER_UUID });
    render(createElement(Probe));

    await waitFor(() => expect(seen.at(-1)).toBe(USER_UUID));
  });

  it('gives null when nobody is logged in', async () => {
    mockRead.mockResolvedValue(null);
    render(createElement(Probe));

    await waitFor(() => expect(seen.at(-1)).toBeNull());
  });

  it('gives null on a failed read, and logs the error only', async () => {
    const failure = new Error('keystore unavailable');
    mockRead.mockRejectedValue(failure);
    render(createElement(Probe));

    await waitFor(() => expect(seen.at(-1)).toBeNull());
    expect(logger.error).toHaveBeenCalledWith('[LoggedInUser] Read failed', failure);
  });

  it('reads once, not on every render', async () => {
    mockRead.mockResolvedValue({ providerUuid: PROVIDER_UUID, creatorUuid: USER_UUID });
    const { rerender } = render(createElement(Probe));
    await waitFor(() => expect(seen.at(-1)).toBe(USER_UUID));

    rerender(createElement(Probe));

    expect(mockRead).toHaveBeenCalledTimes(1);
  });
});
