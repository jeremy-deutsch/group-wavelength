import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:5173'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 95000,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROME_PATH },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: baseURL,
    reuseExistingServer: true,
  },
})
