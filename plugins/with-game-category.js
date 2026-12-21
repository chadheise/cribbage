const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Declares the app a game. From Android 16, tablets ignore an app's orientation lock unless it's
 * a game, and the board would turn under the players.
 * https://developer.android.com/about/versions/16/behavior-changes-16#adaptive-layouts
 */
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults).$['android:appCategory'] = 'game';
    return c;
  });
