// Adds the legacy app's FCM tap target to MainActivity: a push whose click_action is FCM_PLUGIN_HOME_ACTIVITY
// opens the app. Expo's android.intentFilters cannot write it (it always prefixes android.intent.action.).
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const ACTION = 'FCM_PLUGIN_HOME_ACTIVITY';

module.exports = function withFcmTapTarget(config) {
  return withAndroidManifest(config, (modConfig) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(modConfig.modResults);
    const filters = activity['intent-filter'] ?? [];
    // Once only: a prebuild without --clean runs this on a manifest that already has it.
    const present = filters.some((filter) => (filter.action ?? []).some((action) => action.$['android:name'] === ACTION));
    if (!present) {
      activity['intent-filter'] = [
        ...filters,
        {
          action: [{ $: { 'android:name': ACTION } }],
          category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        },
      ];
    }
    return modConfig;
  });
};
