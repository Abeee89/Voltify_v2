import { defineConfig, devices } from '@playwright/test';

/*
 * The e2e runner of M01 (`M01 TEST-PLAN.md` section 1.3, E-101..E-104).
 *
 * Section 2 of the same plan puts e2e on "a seeded fixture class with fixed identifiers on a
 * disposable Neon branch": the journeys below sign in as the demo accounts of
 * `platform/db/seed/demo.ts` (`npm run db:seed:demo -- --allow-demo-host`), against the branch in
 * `DATABASE_URL` of the environment that starts the server.
 *
 * One worker, no parallelism: the four journeys share one database and one dev server, and
 * `E-104` changes a credential on the way through. `reuseExistingServer` keeps a server that is
 * already listening (`npm run dev`), and `E2E_BASE_URL` points the suite at a deployment instead.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './tests/e2e',
  // Vitest owns `tests/**/*.test.{ts,tsx}`; these specs are `*.spec.ts` so the two runners cannot
  // pick up each other's files.
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL,
    locale: 'id-ID',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer:
    process.env.E2E_BASE_URL === undefined
      ? {
          command: 'npm run dev',
          url: baseURL,
          reuseExistingServer: true,
          timeout: 180_000,
        }
      : undefined,
});
