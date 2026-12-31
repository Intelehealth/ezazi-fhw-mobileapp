# Notifications (`core/services/notifications`)

The only place in the app's JavaScript that fires, updates or clears a notification. Every notification type the
JavaScript shows lives here, one file per type, and the module exports one plain function per type (what stays
outside is in section 1). The rest of the app calls those functions; it never calls the notification library itself.

The library is `react-native-notify-kit` (a Notifee fork, New Architecture only; it supports Android and iOS, and this app uses only Android). eslint refuses it
outside this folder, in `src/` and `App.tsx`: `@typescript-eslint/no-restricted-imports` catches `import` and `export`
(`import type` included), and a `no-restricted-syntax` entry catches `require()` and `import()` (with quotes or
backticks) and inline type imports (`import('react-native-notify-kit').X`). `index.js` and
`plugins/` are not linted: keep notify-kit out of them by hand. Built 2026-12-30.

## 1. What stays outside

- Kaveri's two Kotlin notifications in `modules/card-alarm`: "Checking labour cards" and "Labour cards are not
  being created". Both fire when no JavaScript is running (the scan service's start, a refused start, the
  15-minute catch-up job), so they cannot go through this module. They are in the catalog below.
- A push that carries its own notification block, when the app is in the background or closed: Android shows it
  itself, with its default channel and the app icon. Only its tap comes back to the app (section 8).

## 2. The catalog

HIGH = sound and a banner on screen. DEFAULT = sound, no banner. LOW = silent. MIN = silent and folded away.

| Type | Function | Channel id · name | Importance · sound · vibration | Id | Swipe · tap | Status |
|---|---|---|---|---|---|---|
| New-card alert: "Alert!" / "Time to collect the History data!" | `showNewCardAlert()` | `labour-new-card-v1` · New observation cards | HIGH · `al_1` · yes (notify-kit's default) | `labour-new-card` | swipe · opens the app where it was | built (Kaveri's settings, kept on purpose) |
| Low battery: "Low Battery" / "Battery is at N%…" | `showLowBattery(percent, { loud, ongoing })`, `clearLowBattery()` | quiet `battery-warning` · Battery warnings; loud `battery-warning-alert` · Battery warnings (urgent) | quiet LOW · none · none; loud DEFAULT · phone sound · yes | `battery-warning` | ongoing at 30% or below (Clear all keeps it; from Android 14 a swipe removes it until the percentage changes) · opens the app | built (`core/services/batteryGuard` decides when, and how loud) |
| Server message: the Firebase message's own title and body, in full when pulled open | `showServerMessage(title, body)` | `server-messages-v1` · Messages | DEFAULT · phone sound · no | `server-message` | swipe · Home | built |
| Patients shifted to you | `showPatientsShifted(nurseName, count)` | `patients-shifted-v1` · Patients shifted to you | HIGH · phone sound · no | `patients-shifted` | swipe · Home, and a full sync | built |
| Checking labour cards | none (Kotlin) | `labour-card-check` · Labour card check | MIN · silent · none | 7301 | while the scan runs · nothing | native, stays outside |
| Labour cards are not being created | none (Kotlin) | `labour-card-check-failed` · Labour card check stopped | HIGH · channel default · none | 7302 | swipe · opens the app | native, stays outside |
| Chat message (legacy) | none yet | — | legacy: HIGH, phone sound | — | legacy: that patient's chat | waits for the chat screen |
| Incoming video call (legacy) | none yet | — | legacy: HIGH, full screen, 45 s | — | legacy: the call screen | waits for the call screen |
| Sync running (legacy) | none yet | — | legacy: LOW, silent, ongoing | — | nothing | waits on the background sync choice |

The texts are in `src/core/i18n/locales/en.json`: `cardAlert.*`, `batteryGuard.*`, `notifications.*`, and `monitor.*` for the two Kotlin notices (the monitor hands them to `modules/card-alarm`).

## 3. How to fire each one

```ts
import {
  clearLowBattery,
  showLowBattery,
  showNewCardAlert,
  showPatientsShifted,
  showServerMessage,
} from '@/core/services/notifications';

await showNewCardAlert();
await showLowBattery(28, { loud: false, ongoing: true });
await clearLowBattery();
await showServerMessage('Ward update', 'Shift starts at 8');
await showPatientsShifted('Sunita', 2);
```

Each `show…` function creates its channel, then posts. None of these functions throws: a failure is logged. A fixed
id means a new notification of that type replaces the last one.

The module also exports:
- `useNotifications(enabled, onTap)` — `App.tsx` only (section 5).
- `registerNotificationEvents()` — `index.js` only: the app's one notify-kit background listener.
- `isExactAlarmAllowed()`, `openExactAlarmSettings()`, `cancelOldScheduledAlarms(ids)` — the "Alarms & reminders"
  check, its settings page, and cancelling old scheduled notifications (the monitor uses them). `isExactAlarmAllowed`
  and `cancelOldScheduledAlarms` pass a failure on to the caller. `openExactAlarmSettings` resolves even when the page
  did not open (notify-kit only logs that), so a caller waits for the app to come back, with a timeout, as
  `monitor/monitorAccess.ts` does.
- `SERVER_MESSAGE_KIND`, `PATIENTS_SHIFTED_KIND` and `type NotificationTap` — for code that reads taps.

## 4. Files

| File | Holds |
|---|---|
| `notifications.ts` | The private engine: the types, `TRAY_TEMPLATE`, `asText`, `showNotification`, `cancelNotification`, the tap reading (`openTapOnce`, `openSavedTap`) and `clearAllNotifications`. Only files in this folder import it. |
| `newCardAlert.ts`, `lowBattery.ts`, `serverMessage.ts`, `patientsShifted.ts` | One notification type each: its channel, its id, its texts and its function. |
| `alarmSettings.ts` | The exact-alarm check, its settings page, and cancelling old scheduled notifications. |
| `events.ts` | `registerNotificationEvents()`: the app's one `onBackgroundEvent`. It does nothing; taps are read once the app is open. |
| `index.ts` | `useNotifications` and the public exports. `__tests__/useNotifications.test.tsx` checks this exact export list. It cannot see a direct import of another file in this folder (tsc and eslint allow one), so code outside imports only from `@/core/services/notifications`. |

## 5. Taps

- A type's function passes `opens` (a route name from `src/navigation/types.ts`) and `params` (strings only) to
  `showNotification`, beside the title and body (they are not fields of `NotificationKind`). Both travel inside the
  notification.
- `useNotifications(enabled, onTap)` in `App.tsx` reads taps three ways: with the app open (notify-kit's
  foreground event), when the app comes back to the front, and when a tap started the app. Each shown notification,
  and each of its buttons, is handed over once per app run: a notification that stays after a tap (`autoCancel: false`)
  opens its screen on the first tap only. An old copy that notify-kit reads back from the launch intent (it has no
  press action) is ignored.
- `enabled` is "logged in and the database ready", so a tap never opens a screen before its tables exist.
- `App.tsx` passes one module-level `onNotificationTap`: `handleFcmTap` (a patients-shifted tap runs a full sync)
  and then `openNotificationScreen`, in `src/navigation/RootNavigator.tsx`. Core may not import navigation, so the
  function is passed in. It goes back to the screen if it is already in the stack, otherwise it opens it on top.
- A tap on a button (not the notification itself) adds `button: <its id>` to the params.
- Routes are matched by name only: the first type that opens a screen for one patient must give that route a
  `getId`, or a tap brings back the screen of another patient.

## 6. Logout

When `enabled` goes from true to false (logout, or an expired token), every notification the app is showing is
removed, Kaveri's "Labour cards are not being created" included. "Checking labour cards" is a foreground-service
notice: Android keeps it until the scan service stops. A plain unmount (the app swiped from Recents) removes nothing.

## 7. Permission

`POST_NOTIFICATIONS` is asked at Splash, which waits for it. A post without it fails on Android 13 and up; the
engine logs it and the app goes on.

## 8. Push (FCM)

Push lives next door, in `core/services/fcm` (read its README). It shows both push types through this module:
`showServerMessage` and `showPatientsShifted`. Taps on pushes Android showed itself come back as a
`NotificationTap` with `opens: 'Home'`, through the same `onNotificationTap`.

## 9. Channels

- A channel is created right before each post, from the type's settings, with its name translated each time.
- No `sound` makes a silent channel. Use `'default'` for the phone's own sound, or a file in `res/raw` (`al_1`).
- If that file is not in `res/raw` (no prebuild yet, or a wrong name), notify-kit gives no error and the channel gets
  the phone's own sound, which Android then keeps for that channel id. So add the file to `plugins/withAlertSound.js`,
  run the prebuild and install the fresh build before the new channel is first used. If it already happened, give the
  channel a new id or uninstall the app.
- Android fixes a channel's sound, importance and vibration the first time it sees it. To change any of them, give
  the channel a new id (`-v2`); never change them under the old id. The name can change.

Every channel id in use:

| Channel id | Type | Owner |
|---|---|---|
| `labour-new-card-v1` | New-card alert | this module |
| `battery-warning` | Low battery, quiet | this module |
| `battery-warning-alert` | Low battery, loud | this module |
| `server-messages-v1` | Server message | this module |
| `patients-shifted-v1` | Patients shifted to you | this module |
| `labour-card-check` | Checking labour cards | Kotlin, `modules/card-alarm` |
| `labour-card-check-failed` | Labour cards are not being created | Kotlin, `modules/card-alarm` |

## 10. The status-bar icon

Every type starts from `TRAY_TEMPLATE`: `smallIcon: 'ic_notification'` and the time shown. The icon is the legacy
app's white vector, `assets/common/ic_notification.xml`, copied into `res/drawable` by
`plugins/withNotificationIcon.js` at prebuild. Until a prebuild has run, Android shows the launcher icon instead.
A new icon or sound file needs a config plugin (`plugins/withAlertSound.js` copies `al_1` into `res/raw`), then
`npx expo prebuild --clean -p android` and a fresh build.

## 11. For Android developers

| Android | Here |
|---|---|
| `NotificationChannel` | the type's `channel` (`ChannelSettings`) |
| `NotificationCompat.Builder` defaults | `TRAY_TEMPLATE` |
| A builder for one type | a `NotificationKind` in its own file |
| `notify()` / `cancel()` | `showNotification` / `cancelNotification` (private: a type's function calls them) |
| `PendingIntent` extras | `opens` + `params` |
| Reading `getIntent()` on launch | the hook's saved-tap read |
| `FirebaseMessagingService.onMessageReceived` | `handleRemoteMessage` in `core/services/fcm` |
| A flavor's `res/drawable` | the icon plugin |

## 12. Testing

- Code outside this folder that fires a notification mocks `@/core/services/notifications` and checks the
  function call. Example: the battery guard's tests check `showLowBattery(29, { loud: false, ongoing: true })`.
- Only tests inside `notifications/__tests__/` mock `react-native-notify-kit`, and they check the exact arguments of
  `createChannel` and `displayNotification`. Never use notify-kit's own `jest-mock`: its `getInitialNotification`
  returns a test notification by default.
- Those tests mock i18n as `t:key`. `__tests__/texts.test.ts` reads `en.json` itself and checks the exact English of
  every key the types use.

## 13. Rules

- Never use `react-native-notify-kit` outside this folder. eslint refuses it in `src/` and `App.tsx`; `index.js` and
  `plugins/` are not linted.
- One `onBackgroundEvent` in the whole app: `events.ts`. eslint refuses it in every other file in `src/` and
  `App.tsx`; `index.js` is not linted, so never add one there.
- Outside this folder, import only from `@/core/services/notifications`, never from a file inside it. No check
  enforces this.
- `kind`, `shownAt`, `opens` and `button` are reserved data keys: never use them as `params`.
- `params` are strings only.
- Never set a notify-kit field to `undefined`: its validator throws. Leave the key out.
- Title and body show as plain text: the engine escapes `&`, `<` and `>` (`asText`), because notify-kit reads them as
  HTML.
- A long-text style (`BIGTEXT`) is read as HTML too: escape its text with `asText`, as `serverMessage.ts` does.
- Translate the texts in the function, at call time, never at import time.
- No clinical values in a notification's text: it shows on the lock screen.
- Never reuse a channel id with a new sound, importance or vibration (section 9).

## 14. The legacy app

- Ported: the new-card alert, the server message and "patients shifted to you". The low-battery warning is new
  (Kaveri's).
- Waiting for their screens: chat message, incoming video call. Waiting on the background sync choice: sync running.
- Dead in the legacy, not ported: sync progress, success and failure; prescription downloaded; image upload; visit
  uploaded or ended; the 5- and 15-minute timeline reminders.
- Legacy bugs not copied: one shared channel made HIGH in one place and DEFAULT in another; chat and shift sharing
  id 100100, so one replaced the other; every tap target on request code 0; hard-coded English; clear-all on every
  sync.

## 15. How to add a new notification type

1. Add a file in this folder with the type and its function. An example (not a real type; it opens one patient's
   screen, so that route would also need a `getId`, section 5):

   ```ts
   import { AndroidImportance } from 'react-native-notify-kit';

   import { i18n } from '@/core/i18n';

   import { showNotification, type NotificationKind } from './notifications';

   const PROFILE_REMINDER: NotificationKind = {
     name: 'profileReminder',
     id: 'profile-reminder',
     channel: {
       id: 'profile-reminders-v1',
       nameKey: 'notifications.profileReminder.channelName',
       importance: AndroidImportance.DEFAULT,
       sound: 'default',
     },
   };

   export async function showProfileReminder(patientUuid: string): Promise<void> {
     await showNotification(PROFILE_REMINDER, {
       title: i18n.t('notifications.profileReminder.title'),
       body: i18n.t('notifications.profileReminder.body'),
       opens: 'PatientProfile',
       params: { patientUuid },
     });
   }
   ```

2. Put its texts in `src/core/i18n/locales/en.json`, and add them to `__tests__/texts.test.ts`.
3. Export the function from `index.ts` (and a kind-name constant if code reads its taps), and add the names to the
   exact list in `__tests__/useNotifications.test.tsx`.
4. Test it like `__tests__/newCardAlert.test.ts`: mock notify-kit and check the `createChannel` and
   `displayNotification` arguments.
5. Add its row to the catalog (section 2) and its channel to the table (section 9).
6. Call the function from your code.

What a type can set, in its `android` (or a call's `android`, which wins): any notify-kit `NotificationAndroid` field
except `channelId`. The common ones: `smallIcon`, `color`, `largeIcon`, a `style` (`BIGTEXT`, `BIGPICTURE`, `INBOX`,
`MESSAGING` — nothing else), `actions` (buttons; every button's `pressAction` must set `launchActivity: 'default'`: a
button that acts without opening the app is not supported, because notify-kit saves its press and the next
`openSavedTap` opens it as a tap), `ongoing`, `autoCancel` (a notification that stays after a tap opens its screen on
the first tap only, section 5), `progress`, `onlyAlertOnce`, and `pressAction: null` (not tappable). Others, such as
`fullScreenAction`, `timeoutAfter` and `category`, are in notify-kit's `NotificationAndroid` type. Sound, importance and vibration belong to the channel. To change the look of
every type at once, change `TRAY_TEMPLATE`. A custom layout (Android `RemoteViews`) or a call-style notification needs
a native module under `modules/`: notify-kit cannot do either from JavaScript.
