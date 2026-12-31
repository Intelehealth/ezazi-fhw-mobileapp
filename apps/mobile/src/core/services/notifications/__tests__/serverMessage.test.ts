import notifee from 'react-native-notify-kit';

import { SERVER_MESSAGE_KIND, showServerMessage } from '../serverMessage';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn().mockResolvedValue('id'),
    displayNotification: jest.fn().mockResolvedValue('id'),
  },
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
  AndroidStyle: { BIGTEXT: 1 },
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

  it("posts the server's own title and body with a fixed id, the whole text when pulled open, and a tap opens Home", async () => {
    await showServerMessage('Ward update', 'Shift starts at 8');

    expect(notifee.displayNotification).toHaveBeenCalledWith({
      id: 'server-message',
      title: 'Ward update',
      body: 'Shift starts at 8',
      data: { kind: 'serverMessage', shownAt: '1700000000000', opens: 'Home' },
      android: {
        smallIcon: 'ic_notification',
        showTimestamp: true,
        sound: 'default',
        style: { type: 1, text: 'Shift starts at 8' },
        channelId: 'server-messages-v1',
      },
    });
  });

  it('escapes the long text too: notify-kit reads it as HTML', async () => {
    await showServerMessage('Ward update', 'Report to <Ward 3> & wait');

    expect((notifee.displayNotification as jest.Mock).mock.calls[0][0].android.style).toEqual({
      type: 1,
      text: 'Report to &lt;Ward 3&gt; &amp; wait',
    });
  });

  it('adds no long-text style to an empty body: notify-kit refuses an empty one', async () => {
    await showServerMessage('Ward update', '');

    expect((notifee.displayNotification as jest.Mock).mock.calls[0][0].android).not.toHaveProperty('style');
  });

  it('names its kind, for code that reads taps', () => {
    expect(SERVER_MESSAGE_KIND).toBe('serverMessage');
  });
});
