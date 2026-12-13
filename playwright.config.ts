import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000';

/*
 * `PROJECT-STRUCTURE.md` section 6: the base URL comes from the environment, so the same config
 * drives the local server, the staging environment and the e2e gate of M11/M12.
 * The device matrix covers `NFR-COMPAT-001`: desktop Chrome/Edge and Android Chrome 120+.
 */
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
