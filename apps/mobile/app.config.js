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
        // Without this, notify-kit's SET_EXACT_AND_ALLOW_WHILE_IDLE backbone
        // trigger silently falls back to an inexact alarm (confirmed via
        // logcat: "SCHEDULE_EXACT_ALARM permission not granted") — Android
        // may then batch/delay delivery by minutes, defeating the whole
        // point of this layer.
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
      [
        'react-native-notify-kit',
        {
          android: {
            foregroundService: {
              // Mirrors the legacy Android app's FOREGROUND_SERVICE_DATA_SYNC
              // permission (CallListenerBackgroundService) for the same job:
              // periodically re-checking local state, not sensors/media/calls.
              types: ['dataSync'],
            },
          },
        },
      ],
    ],
    extra: {},
  },
};
