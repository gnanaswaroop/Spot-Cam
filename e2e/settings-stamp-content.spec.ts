/**
 * Settings: the date and time, and the place, can each be left off the picture. The share message always has both.
 */
import { expect, test } from './fixtures';
import { SITE } from './helpers';

const stored = (page: import('@playwright/test').Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'));

test.describe('Settings: what is written on the picture', () => {
  test('both are on by default, and switching one off is kept after a reload', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    const time = page.getByRole('checkbox', { name: 'Date and time on the picture' });
    const place = page.getByRole('checkbox', { name: 'Place on the picture' });
    await expect(time).toBeChecked();
    await expect(place).toBeChecked();

    await place.uncheck();
    expect((await stored(page)).stampPlace).toBe(false);

    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'Place on the picture' })).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Date and time on the picture' })).toBeChecked();
  });

  test('switching a part back on removes the stored choice', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await page.getByRole('checkbox', { name: 'Date and time on the picture' }).uncheck();
    await page.getByRole('checkbox', { name: 'Date and time on the picture' }).check();
    expect((await stored(page)).stampTime).toBeUndefined();
  });

  test('the note says the share message always has both', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await expect(page.getByText('Both always go in the share message.')).toBeVisible();
  });
});
