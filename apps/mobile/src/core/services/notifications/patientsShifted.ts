import { AndroidImportance } from 'react-native-notify-kit';

import { i18n } from '@/core/i18n';

import { showNotification, type NotificationKind } from './notifications';

/** The kind's name, for code that reads taps (fcm/: a tap on it also syncs). */
export const PATIENTS_SHIFTED_KIND = 'patientsShifted';

const PATIENTS_SHIFTED: NotificationKind = {
  name: PATIENTS_SHIFTED_KIND,
  id: 'patients-shifted', // one id: a new shift replaces the last (the legacy shares id 100100 with chat)
  channel: {
    id: 'patients-shifted-v1',
    nameKey: 'notifications.patientsShifted.channelName',
    importance: AndroidImportance.HIGH,
    sound: 'default',
    vibration: false, // as the legacy's push channels; Android fixes it when the channel is first made
  },
};

/**
 * "New patient(s) shifted to you" / "<nurse> has shifted a patient (some patients) to you". Plural only when
 * count > 1, so 0 reads as one, as in the legacy (not i18next's _one/_other: English treats 0 as "other").
 * A tap opens Home, and App.tsx then runs a full sync too.
 */
export async function showPatientsShifted(nurseName: string, count: number): Promise<void> {
  const many = count > 1;
  await showNotification(PATIENTS_SHIFTED, {
    title: i18n.t(many ? 'notifications.patientsShifted.titleMany' : 'notifications.patientsShifted.titleOne'),
    body: i18n.t(many ? 'notifications.patientsShifted.bodyMany' : 'notifications.patientsShifted.bodyOne', {
      nurse: nurseName,
    }),
    opens: 'Home',
  });
}
