import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:3200';
// GitHub downloads its own browser. On your computer the test uses the Chrome you already have.
const chrome = process.env.CI ? {} : { channel: 'chrome' };

export default defineConfig({
  testDir: 'e2e',
  timeout: 90000, // GitHub's computers are slower
  workers: 1, // the visits share one small site
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: url, trace: 'retain-on-failure',
    // CI has no microphone. Give Chromium a virtual one so it can test permission denial.
    launchOptions: { args: ['--use-fake-device-for-media-stream'] },
  },
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'], ...chrome } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...chrome }, testMatch: 'visit.spec.js' },
  ],
  webServer: { command: 'node --no-warnings e2e/server.mjs', url: url + '/api/health', timeout: 300000, stdout: 'pipe', reuseExistingServer: false },
});
