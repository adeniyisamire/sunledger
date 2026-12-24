import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://localhost:4175',
    viewport: { width: 1440, height: 860 },
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) } } },
    { name: 'firefox', use: { browserName: 'firefox', headless: !process.env.CI, launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } } } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: [
    { command: 'npm run build && npm run preview -- --port 4175 --bypass-lock', url: 'http://localhost:4175', reuseExistingServer: true },
    { command: 'npm run preview -- --outDir pages --port 4176 --bypass-lock', url: 'http://localhost:4176/icon.svg', reuseExistingServer: true },
  ],
});
