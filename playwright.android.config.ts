import { defineConfig } from '@playwright/test';

// Tests that run on an Android emulator, in Chrome on the device. The app is served on port 4173 and reached through `adb reverse`.
export default defineConfig({
  testDir: 'e2e-android',
  timeout: 120_000,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:4173' },
});
