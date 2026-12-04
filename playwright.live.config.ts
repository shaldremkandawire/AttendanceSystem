import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/contract-v1-ui.spec.ts', '**/live-fullstack.spec.ts', '**/phase37-contract.spec.ts'],
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: process.env.NTHAWI_LIVE_FRONTEND_URL || 'http://localhost:3000',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    viewport: { width: 1440, height: 900 },
  },
  webServer: process.env.NTHAWI_LIVE_FRONTEND_URL
    ? undefined
    : {
        command: 'node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
        env: {
          NTHAWI_API_ORIGIN: process.env.NTHAWI_API_ORIGIN || 'http://localhost:3001',
        },
        timeout: 60_000,
      },
})
