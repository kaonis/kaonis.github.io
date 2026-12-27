import { defineConfig, devices } from '@playwright/test'

// One browser at a time keeps the computer usable: `npx playwright test --project chromium`.
export default defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  fullyParallel: true,
  workers: 3,
  reporter: 'line',
  use: { baseURL: 'http://localhost:4632' },
  webServer: { command: 'node tests/serve.mjs', url: 'http://localhost:4632', reuseExistingServer: true },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } } },
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
  ],
})
