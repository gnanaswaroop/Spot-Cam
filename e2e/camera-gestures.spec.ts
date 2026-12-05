/**
 * Gestures on the live camera picture: a double tap takes the photo (or starts and stops a video, in Video mode), in portrait
 * and in landscape; a sideways swipe changes Photo and Video. Taps and drags are sent as mouse events, which browsers turn into
 * the same pointer events a finger makes.
 */
import { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

/** Without video recording there are no Photo and Video modes to swipe between, so these tests skip. */
async function skipIfNoVideo(page: Page) {
  await page.goto('about:blank');
  const ok = await page.evaluate(() => typeof MediaRecorder === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function');
  test.skip(!ok, 'This browser build cannot record video, so it has no Photo and Video modes');
}

async function openCamera(page: Page, context: Parameters<typeof setUpGrantedCamera>[1]) {
  await skipIfNoCameraFrames(page); // some engines cannot produce the fake camera picture
  await setUpGrantedCamera(page, context);
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
}

const picture = (page: Page) => page.locator('video[aria-label]').first();
const videoButton = (page: Page) => page.getByRole('group', { name: 'Camera mode' }).getByRole('button', { name: 'Video', exact: true });
const photoButton = (page: Page) => page.getByRole('group', { name: 'Camera mode' }).getByRole('button', { name: 'Photo', exact: true });

async function centre(page: Page) {
  const box = (await picture(page).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** A drag across the picture: `dx` px sideways. */
async function swipe(page: Page, dx: number) {
  const { x, y } = await centre(page);
  await page.mouse.move(x - dx / 2, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 8 });
  await page.mouse.up();
}

for (const [name, size] of [
  ['portrait', { width: 390, height: 844 }],
  ['landscape', { width: 844, height: 390 }],
] as const) {
  test.describe(`${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(size);
    });

    test('a double tap on the picture takes a photo', async ({ page, context }) => {
      await openCamera(page, context);
      const { x, y } = await centre(page);
      await page.mouse.click(x, y);
      await page.waitForTimeout(400);
      await expect(page.getByTestId('last-photo')).toHaveCount(0); // one tap is not enough
      await page.mouse.dblclick(x, y);
      await expect(page.getByTestId('last-photo')).toHaveCount(1);
    });
  });
}

test.describe('the picture gestures', () => {
  test('swiping right to left moves from Photo to Video, and left to right moves back', async ({ page, context }) => {
    await skipIfNoVideo(page);
    await openCamera(page, context);
    await expect(photoButton(page)).toHaveAttribute('aria-pressed', 'true');
    await swipe(page, -180);
    await expect(videoButton(page)).toHaveAttribute('aria-pressed', 'true');
    await swipe(page, 180);
    await expect(photoButton(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('a short or slow drag does not change the mode', async ({ page, context }) => {
    await skipIfNoVideo(page);
    await openCamera(page, context);
    await swipe(page, -20);
    await expect(photoButton(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('in Video mode a double tap starts the recording and another stops it', async ({ page, context }) => {
    await page.goto('about:blank');
    const canRecord = await page.evaluate(() => typeof MediaRecorder === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function');
    test.skip(!canRecord, 'This browser build has no MediaRecorder or canvas.captureStream, so it cannot record video');
    await openCamera(page, context);
    await swipe(page, -180);
    await expect(videoButton(page)).toHaveAttribute('aria-pressed', 'true');
    const { x, y } = await centre(page);
    await page.mouse.dblclick(x, y);
    await expect(page.getByTestId('recording-timer')).toBeVisible();
    await page.waitForTimeout(800);
    await page.mouse.dblclick(x, y);
    await expect(page.getByTestId('recording-timer')).toHaveCount(0);
  });

  test('a swipe during a recording does not change the mode', async ({ page, context }) => {
    await page.goto('about:blank');
    const canRecord = await page.evaluate(() => typeof MediaRecorder === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function');
    test.skip(!canRecord, 'This browser build has no MediaRecorder or canvas.captureStream, so it cannot record video');
    await openCamera(page, context);
    await swipe(page, -180);
    const { x, y } = await centre(page);
    await page.mouse.dblclick(x, y);
    await expect(page.getByTestId('recording-timer')).toBeVisible();
    await swipe(page, 180);
    await expect(page.getByTestId('recording-timer')).toBeVisible();
    await expect(videoButton(page)).toHaveCount(0); // the mode buttons are hidden while recording
    await page.mouse.dblclick(x, y);
  });
});
