import notifee from 'react-native-notify-kit';

import { registerNotificationEvents } from '../events';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: { onBackgroundEvent: jest.fn() },
}));

beforeEach(() => jest.clearAllMocks());

describe('registerNotificationEvents', () => {
  it("registers the app's one background listener, which does nothing and resolves", async () => {
    registerNotificationEvents();

    expect(notifee.onBackgroundEvent).toHaveBeenCalledTimes(1);
    const listener = (notifee.onBackgroundEvent as jest.Mock).mock.calls[0][0] as (event: unknown) => Promise<void>;
    await expect(listener({ type: 1, detail: {} })).resolves.toBeUndefined();
  });
});
