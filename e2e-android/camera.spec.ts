/**
 * The camera on a real Android emulator: the page opens, the camera starts, and a photo can be taken.
 */
import { expect, test } from '@playwright/test';
import { openChromeOnDevice } from './device';

test('the camera opens in Chrome on the emulator and takes a photo', async () => {
  const { device, context, page } = await openChromeOnDevice();
  try {
    await context.grantPermissions(['camera', 'geolocation'], { origin: 'http://localhost:4173' });
    await page.goto('http://localhost:4173/cam/');
    const capture = page.getByRole('button', { name: 'Capture photo' });
    await expect(capture).toBeEnabled({ timeout: 60_000 });
    await capture.click();
    await expect(page.getByTestId('last-photo')).toHaveCount(1, { timeout: 30_000 });
  } finally {
    await context.close();
    await device.close();
  }
});
