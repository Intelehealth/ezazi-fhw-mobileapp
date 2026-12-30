// Polyfill Intl.PluralRules before anything else so i18next does not fall back
// to compatibilityJSON v3. Required because Hermes in Expo Go ships without
// full ICU data, leaving Intl.PluralRules undefined at runtime.
import 'intl-pluralrules';

// The labour card engine's wake-up (modules/card-alarm): after every alarm, boot, app update or clock
// change, the native CardScanService runs this task while it keeps the device awake. Registered at boot,
// outside the component tree, so it runs with the app closed too.
import { AppRegistry } from 'react-native';
import { CARD_SCAN_TASK, runCardScanTask } from '@/core/services/monitor';
AppRegistry.registerHeadlessTask(CARD_SCAN_TASK, () => runCardScanTask);

// notify-kit's one app-wide background listener, registered by the notifications module (the only code
// that may use notify-kit). It needs no background work: taps are read once the app is open.
import { registerNotificationEvents } from '@/core/services/notifications';
registerNotificationEvents();

// Firebase's one background push handler (pushes that arrive with the app in the background or closed),
// set before the app mounts. A second call would replace it.
import { registerBackgroundHandler } from '@/core/services/fcm';
registerBackgroundHandler();

// `expo/AppEntry`'s hardcoded `../../App` import breaks once node_modules is
// hoisted to the monorepo root, so register the root component directly.
import { registerRootComponent } from 'expo';
import App from './App';
registerRootComponent(App);
