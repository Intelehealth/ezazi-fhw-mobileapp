import notifee from 'react-native-notify-kit';

import { SERVER_MESSAGE_KIND, showServerMessage } from '../serverMessage';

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

describe('showServerMessage', () => {
  it('creates the "Messages" channel: default importance, the phone sound, no vibration (as the legacy), the translated name', async () => {
    await showServerMessage('Ward update', 'Shift starts at 8');

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: 'server-messages-v1',
      importance: 3,
      sound: 'default',
      vibration: false,
      name: 't:notifications.serverMessage.channelName',
    });
  });

  it("posts the server's own title and body with a fixed id, and a tap opens Home", async () => {
    await showServerMessage('Ward update', 'Shift starts at 8');

    expect(notifee.displayNotification).toHaveBeenCalledWith({
      id: 'server-message',
      title: 'Ward update',
      body: 'Shift starts at 8',
      data: { kind: 'serverMessage', shownAt: '1700000000000', opens: 'Home' },
      android: { smallIcon: 'ic_notification', showTimestamp: true, sound: 'default', channelId: 'server-messages-v1' },
    });
  });

  it('names its kind, for code that reads taps', () => {
    expect(SERVER_MESSAGE_KIND).toBe('serverMessage');
  });
});
