/**
 * Dynamic Expo config — required (over app.json) so app name/icon/splash can
 * vary per client at build time via EXPO_PUBLIC_CLIENT_ID, the same variable
 * that selects src/config/clients/* at runtime.
 *
 * Native-facing fields only. Kept deliberately separate from
 * src/config/clients (which is bundled by Metro into the JS runtime) since
 * this file is evaluated by plain Node during `expo prebuild`/`eas build`,
 * not by Metro — it cannot use the '@/' path alias or import TS modules.
 *
 * Nepal and eZAZI (default) are the SAME app (one package/bundle identifier),
 * just reskinned per build — not separate store listings.
 */
const CLIENT_ID = process.env.EXPO_PUBLIC_CLIENT_ID ?? 'nepal';

const CLIENT_NATIVE = {
  nepal: {
    name: 'eLCG नेपाल',
    icon: './assets/clients/nepal/icon_rounded.png',
    splashImage: './assets/clients/nepal/splash.png',
    splashBackgroundColor: '#FFFFFF',
    adaptiveIcon: './assets/clients/nepal/icon_adaptive_fg.png',
    themeColor: '#1F6F78',
  },
  default: {
    name: 'eZAZI',
    icon: './assets/clients/default/icon_white_bg.png',
    // Same two-tone wordmark used on the JS splash (SplashScreen.tsx) so the
    // native boot splash hands off to it with no flash of the old icon.
    splashImage: './assets/clients/default/logo_on_dark.png',
    splashBackgroundColor: '#2E1E91',
    adaptiveIcon: './assets/clients/default/icon_foreground.png',
    themeColor: '#FFFFFF',
  },
};

const client = CLIENT_NATIVE[CLIENT_ID] ?? CLIENT_NATIVE.default;

module.exports = {
  expo: {
    name: client.name,
    slug: 'ezazi-fhw-mobileapp',
    version: '0.1.0',
    scheme: 'ezazi-fhw',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    icon: client.icon,
    ios: {
      supportsTablet: false,
      bundleIdentifier: 'org.intelehealth.ezazi',
      buildNumber: '1',
      infoPlist: {
        NSCameraUsageDescription: 'We need camera access to capture patient photos for ward verification.',
        NSPhotoLibraryUsageDescription:
          'We need photo access so you can attach an existing picture to a patient record.',
        NSFaceIDUsageDescription: 'Authenticate with Face ID to unlock the app.',
        NSLocationWhenInUseUsageDescription: 'Location helps us tag the facility you are working from.',
      },
    },
    android: {
      package: 'org.intelehealth.ezazi',
      versionCode: 1,
      // Firebase (push): the legacy project's file, copied by hand and kept out of git (.gitignore).
      googleServicesFile: './google-services.json',
      adaptiveIcon: {
        foregroundImage: client.adaptiveIcon,
        backgroundColor: client.themeColor,
      },
      permissions: [
        'CAMERA',
        'READ_CONTACTS',
        'READ_EXTERNAL_STORAGE',
        'WRITE_EXTERNAL_STORAGE',
        'READ_MEDIA_IMAGES',
        'POST_NOTIFICATIONS',
        'USE_BIOMETRIC',
        'USE_FINGERPRINT',
        'READ_SMS',
        'RECEIVE_SMS',
        // The card alarms (modules/card-alarm, which declares it too) are exact only with this, and the
        // user must still turn on "Alarms & reminders" (the splash screen requires it, as Android does).
        'SCHEDULE_EXACT_ALARM',
      ],
    },
    plugins: [
      [
        'expo-splash-screen',
        {
          image: client.splashImage,
          resizeMode: 'contain',
          backgroundColor: client.splashBackgroundColor,
        },
      ],
      'expo-asset',
      'expo-sqlite',
      'expo-localization',
      'expo-secure-store',
      'expo-local-authentication',
      '@react-native-community/datetimepicker',
      [
        // Patient photo capture (registration). The strings below are the same
        // text as ios.infoPlist carries, so the two cannot drift apart
        // whichever one the config merge applies last. Android needs no
        // permissions from this plugin that android.permissions does not
        // already declare by hand — CAMERA and READ_MEDIA_IMAGES are there.
        'expo-image-picker',
        {
          photosPermission:
            'We need photo access so you can attach an existing picture to a patient record.',
          cameraPermission:
            'We need camera access to capture patient photos for ward verification.',
        },
      ],
      // Notifications only: the card engine's wake-up is the local module modules/card-alarm (alarm clock +
      // a short foreground service), not notify-kit's dataSync foreground service, which Android 15+ stops
      // after 6 hours (2026-11-06, CARD_ENGINE_ALARM_PLAN.md).
      'react-native-notify-kit',
      // Android's new-card alert sound (al_1) into res/raw, for the notification channel.
      './plugins/withAlertSound',
      // The white status-bar icon into res/drawable, for every notification (smallIcon 'ic_notification').
      './plugins/withNotificationIcon',
      // Firebase Cloud Messaging (push), app before messaging. Needs android.googleServicesFile above.
      '@react-native-firebase/app',
      '@react-native-firebase/messaging',
      // The legacy's FCM tap target on MainActivity (click_action FCM_PLUGIN_HOME_ACTIVITY).
      './plugins/withFcmTapTarget',
    ],
    extra: {},
  },
};
