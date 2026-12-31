import { AndroidImportance, AndroidStyle } from 'react-native-notify-kit';

import { asText, showNotification, type AndroidOptions, type NotificationKind } from './notifications';

/** The kind's name, for code that reads taps (fcm/). */
export const SERVER_MESSAGE_KIND = 'serverMessage';

// Its own channel, instead of the legacy's one "Default Channel" (made HIGH in one place, DEFAULT in another).
const SERVER_MESSAGE: NotificationKind = {
  name: SERVER_MESSAGE_KIND,
  id: 'server-message', // one id: a new message replaces the last (the legacy posts every one as id 1)
  channel: {
    id: 'server-messages-v1',
    nameKey: 'notifications.serverMessage.channelName',
    importance: AndroidImportance.DEFAULT,
    sound: 'default',
    vibration: false, // as the legacy's push channels; Android fixes it when the channel is first made
  },
};

/** A message the server sent, with its own title and body; the whole text shows when pulled open. A tap opens Home. */
export async function showServerMessage(title: string, body: string): Promise<void> {
  // Long text (BIGTEXT), so a long message is not cut to one line. notify-kit refuses an empty text, and reads it as HTML.
  const android: AndroidOptions = body ? { style: { type: AndroidStyle.BIGTEXT, text: asText(body) } } : {};
  await showNotification(SERVER_MESSAGE, { title, body, opens: 'Home', android });
}
