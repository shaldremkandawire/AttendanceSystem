import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/admin-app.spec.ts'],
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: 'http://127.0.0.1:3191',
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: 'node scripts/start-standalone.mjs',
    url: 'http://127.0.0.1:3191',
    reuseExistingServer: !process.env.CI,
    env: {
      HOSTNAME: '127.0.0.1',
      PORT: '3191',
      NTHAWI_APP_AREA: 'admin',
      NTHAWI_ADMIN_ORIGIN: 'http://127.0.0.1:3191',
      NTHAWI_API_ORIGIN: 'http://localhost:3001',
    },
    timeout: 60_000,
  },
})
