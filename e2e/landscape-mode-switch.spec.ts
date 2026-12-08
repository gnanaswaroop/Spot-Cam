/**
 * The Photo and Video switch: in landscape it is part of the capture bar, stacked vertically (as icons) above the capture button,
 * with the gallery at the top and the camera switch at the bottom of the bar. In portrait it keeps its words, outside the bar.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

async function openCamera(page: Page, context: Parameters<typeof setUpGrantedCamera>[1], size: { width: number; height: number }, settings?: object) {
  await skipIfNoCameraFrames(page);
  await page.goto('about:blank');
  const canRecord = await page.evaluate(() => typeof MediaRecorder === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function');
  test.skip(!canRecord, 'This browser build cannot record video, so it has no Photo and Video switch');
  await setUpGrantedCamera(page, context);
  if (settings) await page.addInitScript(s => localStorage.setItem('spotcam-settings', JSON.stringify(s)), settings);
  await page.setViewportSize(size);
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
}

const group = (page: Page) => page.getByRole('group', { name: 'Camera mode' });

test.describe('landscape', () => {
  const size = { width: 844, height: 390 };
  for (const side of ['right', 'left'] as const) {
    test(`with the bar on the ${side}: the switch is inside the bar, as stacked icons, above the capture button and below the gallery`, async ({ page, context }) => {
      await openCamera(page, context, size, side === 'left' ? { captureLandscape: 'left' } : undefined);
      const bar = (await page.getByTestId('control-bar').boundingBox())!;
      const box = (await group(page).boundingBox())!;
      const photo = (await group(page).getByRole('button', { name: 'Photo' }).boundingBox())!;
      const video = (await group(page).getByRole('button', { name: 'Video' }).boundingBox())!;
      const capture = (await page.getByRole('button', { name: 'Capture photo' }).boundingBox())!;
      const gallery = (await page.getByRole('button', { name: 'Open gallery' }).boundingBox())!;
      const flip = (await page.getByRole('button', { name: 'Switch camera' }).boundingBox())!;

      // Inside the bar, in one column.
      expect(box.x).toBeGreaterThanOrEqual(bar.x - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(bar.x + bar.width + 1);
      expect(video.y).toBeGreaterThan(photo.y); // stacked, not side by side
      expect(Math.abs(video.x - photo.x)).toBeLessThan(2);
      // Order down the bar: gallery, switch, capture, camera flip.
      expect(gallery.y + gallery.height).toBeLessThanOrEqual(photo.y + 1);
      expect(video.y + video.height).toBeLessThanOrEqual(capture.y + 1);
      expect(capture.y + capture.height).toBeLessThanOrEqual(flip.y + 1);
      // Icons, no words.
      await expect(group(page).getByText('Photo')).toBeHidden();
      await expect(group(page).getByText('Video')).toBeHidden();
    });
  }

  test('the icons switch the mode, and nothing is cut off by the screen', async ({ page, context }) => {
    await openCamera(page, context, size);
    await group(page).getByRole('button', { name: 'Video' }).click();
    await expect(page.getByRole('button', { name: 'Record video' })).toBeVisible();
    await group(page).getByRole('button', { name: 'Photo' }).click();
    await expect(page.getByRole('button', { name: 'Capture photo' })).toBeVisible();
    const bar = (await page.getByTestId('control-bar').boundingBox())!;
    for (const name of ['Open gallery', 'Photo', 'Video', 'Capture photo', 'Switch camera']) {
      const b = (await page.getByRole('button', { name, exact: name === 'Photo' || name === 'Video' }).first().boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(bar.y - 1);
      expect(b.y + b.height).toBeLessThanOrEqual(bar.y + bar.height + 1);
    }
  });

  test('while recording, the running time takes its place in the bar', async ({ page, context }) => {
    await openCamera(page, context, size);
    await group(page).getByRole('button', { name: 'Video' }).click();
    await page.getByRole('button', { name: 'Record video' }).click();
    const timer = page.getByTestId('recording-timer');
    await expect(timer).toBeVisible();
    const bar = (await page.getByTestId('control-bar').boundingBox())!;
    const t = (await timer.boundingBox())!;
    expect(t.x).toBeGreaterThanOrEqual(bar.x - 1);
    expect(t.x + t.width).toBeLessThanOrEqual(bar.x + bar.width + 1);
    await page.getByRole('button', { name: 'Stop recording' }).click();
  });
});

test.describe('portrait', () => {
  test('the switch keeps its words and sits just outside the bar', async ({ page, context }) => {
    await openCamera(page, context, { width: 390, height: 844 });
    await expect(group(page).getByText('Photo')).toBeVisible();
    await expect(group(page).getByText('Video')).toBeVisible();
    const bar = (await page.getByTestId('control-bar').boundingBox())!;
    const box = (await group(page).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y + 1); // above the bar at the bottom
    const photo = (await group(page).getByRole('button', { name: 'Photo' }).boundingBox())!;
    const video = (await group(page).getByRole('button', { name: 'Video' }).boundingBox())!;
    expect(Math.abs(video.y - photo.y)).toBeLessThan(2); // side by side
  });

  test('with the bar at the top (chosen, with the band at the bottom), the switch sits just below the bar', async ({ page, context }) => {
    await openCamera(page, context, { width: 390, height: 844 }, { infoDock: 'bottom', capturePortrait: 'top' });
    const bar = (await page.getByTestId('control-bar').boundingBox())!;
    const box = (await group(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  });
});
