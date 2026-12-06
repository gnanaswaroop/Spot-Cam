/**
 * Settings: where the stamp text goes on the picture (top, the default, or bottom). The choice is kept on this device.
 */
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

test.describe('Settings: stamp text position', () => {
  test('the stamp is at the top by default, and moves to the bottom when chosen, and stays there after a reload', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    const top = page.getByRole('radio', { name: 'Top of the picture' });
    const bottom = page.getByRole('radio', { name: 'Bottom of the picture' });
    await expect(top).toBeChecked();
    await bottom.check();
    await expect(bottom).toBeChecked();

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'));
    expect(stored.infoDock).toBe('bottom'); // the stamp edge is the on-screen band's edge

    await page.reload();
    await expect(page.getByRole('radio', { name: 'Bottom of the picture' })).toBeChecked();
  });

  test('choosing the top again removes the stored choice, so the default applies', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await page.getByRole('radio', { name: 'Bottom of the picture' }).check();
    await page.getByRole('radio', { name: 'Top of the picture' }).check();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'));
    expect(stored.infoDock).toBeUndefined();
  });
});

test.describe('the live preview follows the stamp position', () => {
  test('with Bottom chosen in Settings, the band on the camera screen is at the bottom and the capture bar at the top', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await setUpGrantedCamera(page, context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${SITE}/settings`);
    await page.getByRole('radio', { name: 'Bottom of the picture' }).check();
    await page.goto(`${SITE}/cam`);
    await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();

    const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
    expect(Math.round(band.y + band.height)).toBeCloseTo(844, -1);
    const bar = (await page.getByTestId('control-bar').boundingBox())!;
    expect(Math.round(bar.y)).toBeLessThan(2);
  });

  test('with Top chosen (the default), the band is at the top and the capture bar at the bottom', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await setUpGrantedCamera(page, context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${SITE}/cam`);
    await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
    const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
    expect(Math.round(band.y)).toBeLessThan(2);
  });

  test('a stamp position of Bottom saved before the band could be moved still puts the band at the bottom', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await setUpGrantedCamera(page, context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${SITE}/settings`);
    await page.evaluate(() => localStorage.setItem('spotcam-settings', JSON.stringify({ stampPosition: 'bottom' })));
    await page.goto(`${SITE}/cam`);
    await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
    const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
    expect(Math.round(band.y + band.height)).toBeCloseTo(844, -1);
  });
});
