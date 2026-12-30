# Push (`core/services/fcm`)

Firebase Cloud Messaging: the device-token upload and incoming pushes, ported from the legacy app's
`MyFirebaseMessagingService` and klivekit's `FirebaseUtils`. Every notification it shows goes through
`core/services/notifications`: read that README first, it has the catalog and the rules. Built 2026-12-30.

## Files

| File | Holds |
|---|---|
| `fcmNative.ts` | The only file that imports `@react-native-firebase/messaging`: six thin wrappers. Every other file and every test uses them; tests mock this file and never load Firebase. |
| `tokenUpload.ts` | `uploadDeviceToken()`: sends the nurse's USER uuid (`readWriterIdentity().creatorUuid`, never the provider uuid), this device's token and the app language to `saveDeviceToken` (`core/api/userSettings.api.ts`: `PUT {SOCKET_URL}/api/mindmap/user_settings`). Without a session it sends nothing and does not ask Firebase. Never throws. |
| `readMessage.ts` | Sorts one push (pure). |
| `shiftChange.ts` | Reads a `SHIFT_CHANGE` push's data (pure). |
| `handleMessage.ts` | `handleRemoteMessage` (one push) and `handleFcmTap` (a patients-shifted tap runs a full sync). |
| `index.ts` | `registerBackgroundHandler` (`index.js`), `useFcm` (`App.tsx`) and `handleFcmTap`. |

## What arrives, and what it does

- Empty data: dropped. Logged out: dropped.
- `actionType` `SHIFT_CHANGE`: only for the nurse whose USER uuid is the push's `toHwUserUuid`. It shows "patients
  shifted to you" (plural only when more than one patient), THEN runs the full sync (`syncForeground`), so the 60 s
  background limit can never swallow the notification. A tap opens Home and syncs again.
- `actionType` `VIDEO_CALL` or `TEXT_CHAT`: logged; they wait for the call and chat screens.
- Any other `actionType`: dropped.
- No `actionType`: the notification block's body decides. No body: dropped. `INVALIDATE_OFFLINE_LOGIN` is only logged
  (this app has no offline login). Anything else, `UPDATE_MIND_MAPS` too, is a server message with the push's own title and body; a
  tap opens Home.

## When it runs

- **App open:** Firebase's foreground listener calls `handleRemoteMessage(message, { appOpen: true })`, and the app
  posts the notification (Android shows nothing while the app is open).
- **App in the background or closed:** the one background handler, set in `index.js` before the app mounts. It runs
  headless, with a 60-second limit. Android has already shown a push that carries a notification block, so it is
  never posted again (a shift push still syncs). A data-only push reaches the handler only with Android priority
  `high`.
- **Taps on pushes Android showed itself:** the one that started the app, and those made with the app in the
  background, become a `NotificationTap` that opens Home (kind `patientsShifted` for a shift push, else
  `serverMessage`).
- **The token:** uploaded once you are logged in with the database ready (`useFcm`), then again when Firebase gives a
  new token (that only fires in the foreground) and on every return to the app. A failure is only logged, at info level, so React
  Native's LogBox never pops on an offline resume. The token is never deleted at logout (neither is the legacy's).

## Setup

- `@react-native-firebase/app` and `/messaging`, exact `26.4.0`. Their plugins and `android.googleServicesFile` are in
  `app.config.js`.
- `google-services.json`: the legacy Firebase project's file, copied by hand into `apps/mobile` and gitignored, as in
  the legacy. Never commit it or print it: it holds API keys.
- `plugins/withFcmTapTarget.js` adds the legacy `FCM_PLUGIN_HOME_ACTIVITY` tap target to `MainActivity`, for a
  server-set `click_action`.
- A native change needs `npx expo prebuild --clean -p android` and a fresh install. Uninstall the old build first,
  or the app fails with "RNFBAppModule not found".

## Rules

- Only `fcmNative.ts` imports Firebase messaging.
- One background handler: `registerBackgroundHandler()` in `index.js`. A second `setBackgroundMessageHandler` call
  replaces the first.
- Never post a push that Android already showed.
- The nurse is `creatorUuid` (`readWriterIdentity()`), never `userUuid` (that is the provider uuid).
