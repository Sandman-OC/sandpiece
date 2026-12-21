import { defineConfig, devices } from '@playwright/test';

// Sandpiece is played on a computer and on an iPhone held sideways, so every
// journey runs against the built app in desktop Chromium, in Playwright's
// WebKit (Safari's engine) at a computer's size, and in WebKit at an iPhone's
// landscape size. E2E_PORT moves the
// journeys aside when another copy of the app already holds the usual port.
const port = Number(process.env.E2E_PORT ?? 4174);

export default defineConfig({
  testDir: 'e2e',
  outputDir: process.env.E2E_OUTPUT_DIR ?? 'test-results',
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${port}`,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 15 landscape'] } },
  ],
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
