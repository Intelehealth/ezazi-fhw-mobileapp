// Copies the white status-bar icon into Android res/drawable at prebuild, so every notification can
// use it by name (smallIcon 'ic_notification'). android/ is generated (CLAUDE.md tripwire 7).
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

// A byte copy of the legacy app's app/src/ezaziDefault/res/drawable/ic_notification.xml (white only).
const ICON = 'assets/common/ic_notification.xml';

module.exports = function withNotificationIcon(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const drawableDir = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res/drawable');
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.copyFileSync(
        path.join(modConfig.modRequest.projectRoot, ICON),
        path.join(drawableDir, 'ic_notification.xml'),
      );
      return modConfig;
    },
  ]);
};
