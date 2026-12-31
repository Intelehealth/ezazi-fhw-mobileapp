import { AndroidImportance } from 'react-native-notify-kit';

import { i18n } from '@/core/i18n';

import { showNotification, type NotificationKind } from './notifications';

// Kaveri's settings, kept on purpose (owner, 2026-12-30). The legacy differs: a DEFAULT channel, the
// phone's own sound with al_1 played separately (not during a call), and a tap opened Home.
const NEW_CARD_ALERT: NotificationKind = {
  name: 'newCardAlert',
  id: 'labour-new-card', // one id: each alert replaces the last (the legacy posts every one as id 100)
  channel: {
    id: 'labour-new-card-v1', // Android fixes a channel's sound and importance: changing either needs a new id
    nameKey: 'cardAlert.channelName',
    importance: AndroidImportance.HIGH,
    sound: 'al_1', // res/raw/al_1, bundled by plugins/withAlertSound.js; named without its extension
  },
};

/** "Alert!" / "Time to collect the History data!" with the al_1 sound, after a scan creates a card. */
export async function showNewCardAlert(): Promise<void> {
  await showNotification(NEW_CARD_ALERT, { title: i18n.t('cardAlert.title'), body: i18n.t('cardAlert.body') });
}
