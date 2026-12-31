import notifee from 'react-native-notify-kit';

import { showNewCardAlert } from '../newCardAlert';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn().mockResolvedValue('id'),
    displayNotification: jest.fn().mockResolvedValue('id'),
  },
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
}));
jest.mock('@/core/i18n', () => ({ i18n: { t: (key: string) => `t:${key}` } }));
jest.mock('@/core/utils/datetime', () => ({ nowMs: () => 1_700_000_000_000 }));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

beforeEach(() => jest.clearAllMocks());

describe('showNewCardAlert', () => {
  it("creates Kaveri's channel: high importance, the al_1 sound, the translated name", async () => {
    await showNewCardAlert();

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: 'labour-new-card-v1',
      importance: 4,
      sound: 'al_1',
      name: 't:cardAlert.channelName',
    });
  });

  it('posts "Alert!" with a fixed id, so a new alert replaces the last, and opens no screen', async () => {
    await showNewCardAlert();

    expect(notifee.displayNotification).toHaveBeenCalledWith({
      id: 'labour-new-card',
      title: 't:cardAlert.title',
      body: 't:cardAlert.body',
      data: { kind: 'newCardAlert', shownAt: '1700000000000' },
      android: { smallIcon: 'ic_notification', showTimestamp: true, sound: 'al_1', channelId: 'labour-new-card-v1' },
    });
  });
});
