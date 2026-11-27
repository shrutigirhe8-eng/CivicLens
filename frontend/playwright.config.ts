import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: { executablePath: process.env.CIVICLENS_BROWSER_PATH },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    env: {
      CIVICLENS_API_TARGET: process.env.CIVICLENS_API_TARGET ?? 'http://127.0.0.1:8080',
    },
  },
})
