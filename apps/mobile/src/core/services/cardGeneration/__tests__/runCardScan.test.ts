import { secureStorage } from '@/core/services/storage/secure-storage';

import { runCardScan } from '..';
import { showNewCardAlert } from '@/core/services/notifications';
import { scanAllVisits } from '../scan';

jest.mock('@/core/services/storage/secure-storage', () => ({ secureStorage: { get: jest.fn() } }));
jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle') }));
jest.mock('@/core/db/init', () => ({ ensureSchema: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/core/config/env', () => ({ env: { DEV_SEED: false } }));
jest.mock('../scan', () => ({ scanAllVisits: jest.fn() }));
jest.mock('@/core/services/notifications', () => ({ showNewCardAlert: jest.fn().mockResolvedValue(undefined) }));

const RESULT = { cardsCreated: 1, decisionPendingSet: 0, missedMarkers: 0, preSyncDue: 0 };
const session = (values: Record<string, string | null>) =>
  (secureStorage.get as jest.Mock).mockImplementation(async (key: string) => values[key] ?? null);

describe('runCardScan', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (scanAllVisits as jest.Mock).mockReturnValue(RESULT);
  });

  it('scans as the logged-in provider and user', async () => {
    session({ accessToken: 't', userUuid: 'provider-1', creatorUuid: 'user-1' });

    await expect(runCardScan(1000)).resolves.toEqual(RESULT);
    expect(scanAllVisits).toHaveBeenCalledWith({ providerUuid: 'provider-1', creatorUuid: 'user-1' }, 1000, 'db-handle');
  });

  it('touches nothing without a session', async () => {
    session({ userUuid: 'provider-1', creatorUuid: 'user-1' });

    await expect(runCardScan()).resolves.toBeNull();
    expect(scanAllVisits).not.toHaveBeenCalled();
  });

  it('opens no database when logout happens while the schema check runs', async () => {
    let tokenReads = 0;
    (secureStorage.get as jest.Mock).mockImplementation(async (key: string) => {
      if (key === 'accessToken') return tokenReads++ === 0 ? 't' : null;
      return { userUuid: 'provider-1', creatorUuid: 'user-1' }[key] ?? null;
    });

    await expect(runCardScan()).resolves.toBeNull();
    expect(scanAllVisits).not.toHaveBeenCalled();
  });

  it('runs one scan at a time: an overlapping call with the same time shares the result', async () => {
    session({ accessToken: 't', userUuid: 'provider-1', creatorUuid: 'user-1' });

    const [first, second] = await Promise.all([runCardScan(1000), runCardScan(1000)]);
    expect(first).toBe(second);
    expect(scanAllVisits).toHaveBeenCalledTimes(1);

    await runCardScan(2000);
    expect(scanAllVisits).toHaveBeenCalledTimes(2);
  });

  it('an overlapping call with a later time gets one more scan at that time, never the older result', async () => {
    session({ accessToken: 't', userUuid: 'provider-1', creatorUuid: 'user-1' });
    const later = { ...RESULT, cardsCreated: 0 };
    (scanAllVisits as jest.Mock).mockReturnValueOnce(RESULT).mockReturnValueOnce(later);

    const [first, second] = await Promise.all([runCardScan(1000), runCardScan(5000)]);

    expect(first).toBe(RESULT);
    expect(second).toBe(later);
    expect((scanAllVisits as jest.Mock).mock.calls.map((call) => call[1])).toEqual([1000, 5000]);
  });

  it('several later calls share one follow-up scan, at the latest of their times', async () => {
    session({ accessToken: 't', userUuid: 'provider-1', creatorUuid: 'user-1' });

    await Promise.all([runCardScan(1000), runCardScan(3000), runCardScan(7000), runCardScan(500)]);

    expect((scanAllVisits as jest.Mock).mock.calls.map((call) => call[1])).toEqual([1000, 7000]);
  });

  it('a failed scan still lets the follow-up run', async () => {
    session({ accessToken: 't', userUuid: 'provider-1', creatorUuid: 'user-1' });
    (scanAllVisits as jest.Mock).mockImplementationOnce(() => {
      throw new Error('db busy');
    });

    const [first, second] = await Promise.allSettled([runCardScan(1000), runCardScan(2000)]);

    expect(first.status).toBe('rejected');
    expect(second).toEqual({ status: 'fulfilled', value: RESULT });
  });

  it('alerts only when a card was created, and a failed alert does not fail the scan', async () => {
    session({ accessToken: 't', userUuid: 'provider-1', creatorUuid: 'user-1' });

    await runCardScan();
    expect(showNewCardAlert).toHaveBeenCalledTimes(1);

    (scanAllVisits as jest.Mock).mockReturnValue({ ...RESULT, cardsCreated: 0 });
    await runCardScan();
    expect(showNewCardAlert).toHaveBeenCalledTimes(1);

    (scanAllVisits as jest.Mock).mockReturnValue(RESULT);
    (showNewCardAlert as jest.Mock).mockRejectedValueOnce(new Error('no channel'));
    await expect(runCardScan()).resolves.toEqual(RESULT);
  });

  // The dev stand-in creator is covered where it lives: core/session/__tests__/writerIdentity.test.ts.
});
