import { _android as android, type AndroidDevice, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { skipChromeFirstRun } from './first-run';

/**
 * Opens Chrome on the Android device (the emulator) through Playwright's Android support, after the first-run screens are
 * passed, so Playwright starts Chrome in a state it can drive. The app is at http://localhost:4173 on the device (`adb reverse`).
 */
export async function openChromeOnDevice(): Promise<{ device: AndroidDevice; context: BrowserContext; page: Page }> {
  execFileSync('adb', ['wait-for-device']);
  skipChromeFirstRun();
  const [device] = await android.devices();
  if (!device) throw new Error('No Android device found: is the emulator running and visible to adb?');
  const context = await device.launchBrowser();
  const page = context.pages()[0] ?? (await context.newPage());
  return { device, context, page };
}
