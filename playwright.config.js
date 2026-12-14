import { defineConfig } from '@playwright/test'
const port = 42639
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  timeout: 45000,
  use: {
    actionTimeout: 9000,
    baseURL: 'http://127.0.0.1:' + port,
    channel: process.env.TEST_BROWSER || (process.platform === 'win32' ? 'msedge' : undefined),
    headless: true,
  },
})
