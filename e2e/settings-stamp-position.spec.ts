/**
 * Settings: where the stamp text goes on the picture (top, the default, or bottom). The choice is kept on this device.
 */
import { expect, test } from './fixtures';
import { SITE } from './helpers';

test.describe('Settings: stamp text position', () => {
  test('the stamp is at the top by default, and moves to the bottom when chosen, and stays there after a reload', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    const top = page.getByRole('radio', { name: 'Top of the picture' });
    const bottom = page.getByRole('radio', { name: 'Bottom of the picture' });
    await expect(top).toBeChecked();
    await bottom.check();
    await expect(bottom).toBeChecked();

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'));
    expect(stored.stampPosition).toBe('bottom');

    await page.reload();
    await expect(page.getByRole('radio', { name: 'Bottom of the picture' })).toBeChecked();
  });

  test('choosing the top again removes the stored choice, so the default applies', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await page.getByRole('radio', { name: 'Bottom of the picture' }).check();
    await page.getByRole('radio', { name: 'Top of the picture' }).check();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'));
    expect(stored.stampPosition).toBeUndefined();
  });
});
