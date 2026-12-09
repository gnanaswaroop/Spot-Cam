/**
 * The Settings page: the everyday settings come first, the rarely changed ones last, and the reset is the very last thing.
 * Reset puts every setting back to its default (the language included) and keeps the photos and videos.
 */
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, takePhotos } from './helpers';

const ORDER = ['stamp', 'capture', 'video', 'keep', 'photos', 'gestures', 'maps', 'signature', 'language', 'cache', 'radius', 'friend', 'about', 'reset'];

test.describe('Settings: order of the sections', () => {
  test('the everyday settings come first and the reset is last', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await expect(page.getByRole('heading', { name: 'Reset settings' })).toBeVisible();
    const ids = await page.locator('main [id$="-heading"]').evaluateAll(els => els.map(e => e.id.replace(/-heading$/, '')));
    expect(ids).toEqual(ORDER);
  });
});

test.describe('Settings: reset all settings', () => {
  const changed = { infoDock: 'bottom', capturePortrait: 'side', captureLandscape: 'left', stampMap: 'off', language: 'fr' };

  test('after confirming, every setting is back to its default, the language included, and the photos stay', async ({ page, context }) => {
    await setUpGrantedCamera(page, context);
    await takePhotos(page, 1);
    await page.goto(`${SITE}/settings`);
    await page.evaluate(s => localStorage.setItem('spotcam-settings', JSON.stringify(s)), changed);
    await page.reload();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('spotcam-settings'))).not.toBeNull();

    page.once('dialog', dialog => dialog.accept());
    await page.getByTestId('reset-settings').click();

    await expect.poll(() => page.evaluate(() => localStorage.getItem('spotcam-settings'))).toBeNull();
    await expect(page.getByRole('heading', { name: 'Reset settings' })).toBeVisible(); // back on the page, in English again
    // The count is the same; the words are in English again because the language was reset too.
    await expect(page.getByTestId('photo-count')).toHaveText(/^1\D/);
  });

  test('cancelling leaves every setting as it was', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await page.evaluate(s => localStorage.setItem('spotcam-settings', JSON.stringify(s)), changed);
    await page.reload();

    page.once('dialog', dialog => dialog.dismiss());
    await page.getByTestId('reset-settings').click();

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'));
    expect(stored).toEqual(changed);
  });
});
