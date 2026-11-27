import { defineConfig } from '@playwright/test'

const externalPreview = process.env.WORKSURE_TEST_BASE_URL
export default defineConfig({
  testDir: './tests',
  workers: 2,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: externalPreview || 'http://127.0.0.1:3187',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    viewport: { width: 1440, height: 900 },
  },
  webServer: externalPreview
    ? undefined
    : {
        command: 'npm run dev -- --hostname 127.0.0.1 --port 3187',
        url: 'http://127.0.0.1:3187',
        env: { NEXT_PUBLIC_WORKSURE_DEMO: 'true', NEXT_PUBLIC_WORKSURE_API_URL: '' },
        timeout: 120_000,
      },
})
