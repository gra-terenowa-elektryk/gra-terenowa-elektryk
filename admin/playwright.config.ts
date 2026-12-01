import { defineConfig } from '@playwright/test';

const E2E_API_PORT = '8765';
const E2E_API_HOST = `http://127.0.0.1:${E2E_API_PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: `python -m uvicorn app.main:app --host 127.0.0.1 --port ${E2E_API_PORT}`,
      cwd: '../api',
      url: `${E2E_API_HOST}/openapi.json`,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: 'sqlite://:memory:',
        ADMIN_TOKEN: 'dev',
      },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_API_PROXY_TARGET: E2E_API_HOST,
      },
    },
  ],
});