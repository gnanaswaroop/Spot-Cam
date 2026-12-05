import { _android as android, type AndroidDevice, type BrowserContext, type Page } from '@playwright/test';
import { skipChromeFirstRun } from './first-run';

/**
 * Opens Chrome on the first Android device (the emulator) through Playwright's Android support: Playwright installs its driver
 * on the device, starts Chrome with its DevTools enabled, and gives back a browser context to drive.
 * The app is reached at http://localhost:4173 on the device, which the workflow forwards with `adb reverse`.
 */
export async function openChromeOnDevice(): Promise<{ device: AndroidDevice; context: BrowserContext; page: Page }> {
  const [device] = await android.devices();
  if (!device) throw new Error('No Android device found: is the emulator running and visible to adb?');
  skipChromeFirstRun();
  await device.shell('am force-stop com.android.chrome');
  const context = await device.launchBrowser();
  const page = context.pages()[0] ?? (await context.newPage());
  return { device, context, page };
}
