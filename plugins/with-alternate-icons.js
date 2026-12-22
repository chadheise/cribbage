const { IOSConfig, withDangerousMod, withXcodeProject } = require('expo/config-plugins');
const { copyFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

/**
 * Adds the icons that settings can switch to on iOS (modules/app-icon): one that stays light
 * and one that stays dark, whatever the system's appearance. Both keep the tinted icon.
 * The images are drawn by scripts/generate-brand.mjs.
 */
const ICONS = {
  AppIconLight: { look: 'assets/icon.png', tinted: 'assets/icon-tinted.png' },
  AppIconDark: { look: 'assets/icon-dark.png', tinted: 'assets/icon-tinted.png' },
};

const image = (filename, appearance) => ({
  filename,
  idiom: 'universal',
  platform: 'ios',
  size: '1024x1024',
  ...(appearance && { appearances: [{ appearance: 'luminosity', value: appearance }] }),
});

const withIconSets = (config) =>
  withDangerousMod(config, [
    'ios',
    (c) => {
      const { projectRoot } = c.modRequest;
      const catalog = join(IOSConfig.Paths.getSourceRoot(projectRoot), 'Images.xcassets');
      for (const [name, { look, tinted }] of Object.entries(ICONS)) {
        const dir = join(catalog, `${name}.appiconset`);
        mkdirSync(dir, { recursive: true });
        copyFileSync(join(projectRoot, look), join(dir, 'icon.png'));
        copyFileSync(join(projectRoot, tinted), join(dir, 'icon-tinted.png'));
        const contents = {
          // The same look in light and dark appearance.
          images: [image('icon.png'), image('icon.png', 'dark'), image('icon-tinted.png', 'tinted')],
          info: { author: 'expo', version: 1 },
        };
        writeFileSync(join(dir, 'Contents.json'), JSON.stringify(contents, null, 2));
      }
      return c;
    },
  ]);

const withIconNames = (config) =>
  withXcodeProject(config, (c) => {
    c.modResults.updateBuildProperty('ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES', `"${Object.keys(ICONS).join(' ')}"`);
    return c;
  });

module.exports = (config) => withIconNames(withIconSets(config));
