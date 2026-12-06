/**
 * The capture bar's place on the camera screen, chosen in Settings: top or bottom in portrait, left or right in landscape.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

async function chooseInSettings(page: Page, label: string) {
  await page.goto(`${SITE}/settings`);
  await page.getByRole('radio', { name: label, exact: true }).check();
}

async function openCamera(page: Page, context: Parameters<typeof setUpGrantedCamera>[1], size: { width: number; height: number }) {
  await skipIfNoCameraFrames(page);
  await setUpGrantedCamera(page, context);
  await page.setViewportSize(size);
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
  return (await page.getByTestId('control-bar').boundingBox())!;
}

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

test.describe('capture bar position', () => {
  test('at the bottom in portrait and the right in landscape by default', async ({ page, context }) => {
    const p = await openCamera(page, context, portrait);
    expect(Math.round(p.y + p.height)).toBeCloseTo(portrait.height, -1);
    await page.setViewportSize(landscape);
    const l = (await page.getByTestId('control-bar').boundingBox())!;
    expect(Math.round(l.x + l.width)).toBeCloseTo(landscape.width, -1);
  });

  test('moves to the top in portrait when chosen in Settings (the band is moved to the bottom first)', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await setUpGrantedCamera(page, context);
    await chooseInSettings(page, 'Top');
    // The on-screen band is across the top by default, which would cover a top bar, so the bar goes to the bottom then.
    // Moving the band to the bottom leaves the top free for the bar.
    await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}');
      localStorage.setItem('spotcam-settings', JSON.stringify({ ...stored, infoDock: 'bottom' }));
    });
    const box = await openCamera(page, context, portrait);
    expect(Math.round(box.y)).toBeLessThan(2);
    const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
    expect(band.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
  });

  test('stays at the bottom while the band is across the top, even when the top is chosen', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await setUpGrantedCamera(page, context);
    await chooseInSettings(page, 'Top');
    const box = await openCamera(page, context, portrait);
    expect(Math.round(box.y + box.height)).toBeCloseTo(portrait.height, -1);
  });

  test('moves to the left in landscape when chosen in Settings', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await setUpGrantedCamera(page, context);
    await chooseInSettings(page, 'Left');
    await openCamera(page, context, landscape);
    const box = (await page.getByTestId('control-bar').boundingBox())!;
    expect(Math.round(box.x)).toBeLessThan(2);
  });
});
