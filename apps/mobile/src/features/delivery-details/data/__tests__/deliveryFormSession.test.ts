import { isDeliveryFormOpen, resetDeliveryFormGate } from '@/core/services/cardGeneration';
import { scanAndRearm } from '@/core/services/monitor';

import { openDeliveryFormSession } from '../deliveryFormSession';

jest.mock('@/core/services/monitor', () => ({ scanAndRearm: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

describe('openDeliveryFormSession', () => {
  beforeEach(() => {
    resetDeliveryFormGate();
    (scanAndRearm as jest.Mock).mockReset().mockResolvedValue(undefined);
  });

  it('holds the visit while open and releases it with one rescan when closed', async () => {
    const session = openDeliveryFormSession('visit-1');
    expect(isDeliveryFormOpen('visit-1')).toBe(true);
    expect(isDeliveryFormOpen('visit-2')).toBe(false);

    await session.close();
    expect(isDeliveryFormOpen('visit-1')).toBe(false);
    expect(scanAndRearm).toHaveBeenCalledTimes(1);
    expect(scanAndRearm).toHaveBeenCalledWith('stageChange');
  });

  it('closing twice rescans once', async () => {
    const session = openDeliveryFormSession('visit-1');
    await session.close();
    await session.close();
    expect(scanAndRearm).toHaveBeenCalledTimes(1);
  });

  it('two sessions for one visit: closing the first keeps the visit held; each session closes once', async () => {
    const first = openDeliveryFormSession('visit-1');
    const second = openDeliveryFormSession('visit-1');
    await first.close();
    await first.close(); // idempotent: must not release the second session's hold
    expect(isDeliveryFormOpen('visit-1')).toBe(true);
    await second.close();
    expect(isDeliveryFormOpen('visit-1')).toBe(false);
  });

  it('releases the visit even when the rescan fails', async () => {
    (scanAndRearm as jest.Mock).mockRejectedValue(new Error('boom'));
    const session = openDeliveryFormSession('visit-1');
    await expect(session.close()).resolves.toBeUndefined();
    expect(isDeliveryFormOpen('visit-1')).toBe(false);
  });
});
