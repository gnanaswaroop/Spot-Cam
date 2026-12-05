/**
 * Settings: the version number and when this version was built, in UTC, with the device's own time zone shown as well.
 */
import { test, expect } from './fixtures';
import { SITE } from './helpers';

test.describe('Settings: about', () => {
  test('shows the version number and when it was last updated', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await expect(page.getByRole('heading', { name: 'About SpotCam' })).toBeVisible();
    await expect(page.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible();
    const when = page.locator('time');
    await expect(when).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    await expect(when).toContainText('Last updated');
  });
});
