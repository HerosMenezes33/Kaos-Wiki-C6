import { defineConfig, devices } from '@playwright/test'

const externalBaseURL = process.env.KAOS_E2E_BASE_URL
const baseURL = externalBaseURL || 'http://127.0.0.1:44211'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 2,
  expect: { timeout: 10000 },
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL,
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
  ],
  webServer: externalBaseURL ? undefined : {
    command: 'node scripts/start-e2e-backend.mjs',
    url: `${baseURL}/api/health`,
    timeout: 90_000,
    reuseExistingServer: false,
  },
})
