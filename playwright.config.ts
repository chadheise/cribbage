import { defineConfig } from '@playwright/test';

const PORT = 8099;

/** Screenshot tests of the game screen, run against the web build at each device's size. */
export default defineConfig({
  testDir: 'screenshots',
  testMatch: '*.shots.ts',
  outputDir: 'screenshots/results',
  // Fonts differ between systems, so each keeps its own reference images.
  snapshotPathTemplate: 'screenshots/reference-{platform}/{arg}{ext}',
  globalTeardown: './screenshots/gallery.ts',
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002 } },
  use: { browserName: 'chromium', baseURL: `http://localhost:${PORT}`, colorScheme: 'light' },
  webServer: {
    command: `npx expo export --platform web && npx expo serve --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 120_000,
  },
});
