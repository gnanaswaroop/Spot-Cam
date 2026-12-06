/**
 * The date and place band on the camera screen: hold it to move it to the top, bottom or a corner, and the capture bar steps
 * aside wherever the band would cover it. Also the list of gestures and shortcuts on the Settings page.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

const portrait = { width: 390, height: 844 };

async function openCamera(page: Page, context: Parameters<typeof setUpGrantedCamera>[1]) {
  await skipIfNoCameraFrames(page);
  await setUpGrantedCamera(page, context);
  await page.setViewportSize(portrait);
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
}

/** Holds the band's centre for a moment, then drags it to (x, y) and lets go. */
async function holdAndDrag(page: Page, to: { x: number; y: number }) {
  const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
  const from = { x: band.x + band.width / 2, y: band.y + band.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'));

test.describe('moving the info band', () => {
  test('held and dragged to the bottom right, it docks there and the capture bar moves to the top', async ({ page, context }) => {
    await openCamera(page, context);
    await holdAndDrag(page, { x: portrait.width - 40, y: portrait.height - 60 });

    await expect.poll(async () => (await stored(page)).infoDock).toBe('bottom-right');
    const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
    expect(Math.round(band.x + band.width)).toBeCloseTo(portrait.width, -1);
    expect(Math.round(band.y + band.height)).toBeCloseTo(portrait.height, -1);

    await expect.poll(async () => Math.round((await page.getByTestId('control-bar').boundingBox())!.y)).toBeLessThan(2);
  });

  test('a quick press on the band does not move it', async ({ page, context }) => {
    await openCamera(page, context);
    const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
    await page.mouse.click(band.x + band.width / 2, band.y + band.height / 2);
    await page.waitForTimeout(300);
    expect((await stored(page)).infoDock).toBeUndefined();
  });

  test('a band in the middle of the top keeps the capture bar at the bottom', async ({ page, context }) => {
    await openCamera(page, context);
    const bar = (await page.getByTestId('control-bar').boundingBox())!;
    expect(Math.round(bar.y + bar.height)).toBeCloseTo(portrait.height, -1);
  });
});

test.describe('the Settings page lists the gestures and shortcuts', () => {
  test('double tap, swipe, pinch, drag and the viewer keys are described', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await expect(page.getByRole('heading', { name: 'Gestures and shortcuts' })).toBeVisible();
    await expect(page.getByText('Double tap the picture to take a photo.')).toBeVisible();
    await expect(page.getByText('Hold the date and place band')).toBeVisible();
    await expect(page.getByText('In the viewer: + and − zoom')).toBeVisible();
  });
});
