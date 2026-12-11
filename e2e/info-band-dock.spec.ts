/**
 * Dragging the date and place band (with the small map on it) always ends docked to an edge: let go in the upper half and it
 * sits against the top, in the lower half against the bottom, never floating in the middle of the picture; left, middle and right
 * thirds pick the left corner, the whole width, or the right corner. The capture bar then steps aside so nothing overlaps.
 * Checked in portrait and in landscape.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

const GREEN_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgOMEAAAGUAMlBGJ3rAAAAAElFTkSuQmCC', 'base64');

const sizes = [
  ['portrait', { width: 390, height: 844 }],
  ['landscape', { width: 844, height: 390 }],
] as const;

/** Where to let go (fractions of the screen) and the dock that must result. */
const drops = [
  ['upper left', 0.12, 0.2, 'top-left'],
  ['upper middle', 0.5, 0.2, 'top'],
  ['upper right', 0.88, 0.2, 'top-right'],
  ['just above the middle', 0.5, 0.45, 'top'],
  ['just below the middle', 0.5, 0.55, 'bottom'],
  ['lower left', 0.12, 0.8, 'bottom-left'],
  ['lower middle', 0.5, 0.8, 'bottom'],
  ['lower right', 0.88, 0.8, 'bottom-right'],
] as const;

async function openCamera(page: Page, context: Parameters<typeof setUpGrantedCamera>[1], size: { width: number; height: number }) {
  await skipIfNoCameraFrames(page);
  await setUpGrantedCamera(page, context);
  await page.route(/tile\.openstreetmap\.org/, route => route.fulfill({ status: 200, contentType: 'image/png', body: GREEN_TILE }));
  await page.setViewportSize(size);
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
  await expect(page.getByTestId('live-map')).toBeVisible();
}

async function holdAndDrag(page: Page, to: { x: number; y: number }) {
  const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
  // Hold on the text (not on a button).
  const from = { x: band.x + band.width / 2, y: band.y + band.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [orientation, size] of sizes) {
  test.describe(`docking the band (${orientation})`, () => {
    for (const [label, fx, fy, portraitDock] of drops) {
      // In landscape the band only goes across the top or the bottom: a left or right drop docks to that edge, not a corner.
      const dock = orientation === 'landscape' ? portraitDock.replace(/-(left|right)$/, '') : portraitDock;
      test(`let go ${label}: docks ${dock}, against the ${dock.startsWith('top') ? 'top' : 'bottom'} edge`, async ({ page, context }) => {
        await openCamera(page, context, size);
        await holdAndDrag(page, { x: size.width * fx, y: size.height * fy });

        await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'))).infoDock ?? 'top').toBe(dock);
        const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
        if (dock.startsWith('top')) expect(Math.round(band.y)).toBeLessThanOrEqual(1);
        else expect(Math.round(band.y + band.height)).toBeGreaterThanOrEqual(size.height - 1);
        if (orientation === 'portrait' && portraitDock.endsWith('left')) expect(Math.round(band.x)).toBeLessThanOrEqual(1);
        if (orientation === 'portrait' && portraitDock.endsWith('right')) expect(Math.round(band.x + band.width)).toBeGreaterThanOrEqual(size.width - 1);

        // The map stays inside the band, and the capture bar is not under it.
        const map = (await page.getByTestId('live-map').boundingBox())!;
        expect(map.y).toBeGreaterThanOrEqual(band.y - 1);
        expect(map.y + map.height).toBeLessThanOrEqual(band.y + band.height + 1);
        const bar = (await page.getByTestId('control-bar').boundingBox())!;
        expect(overlap(band, bar), 'capture bar under the band').toBe(false);
        // Nothing is left floating off screen.
        expect(band.x).toBeGreaterThanOrEqual(-1);
        expect(band.x + band.width).toBeLessThanOrEqual(size.width + 1);
      });
    }

    test('let go exactly in the middle of the picture: it still docks to an edge, never floats there', async ({ page, context }) => {
      await openCamera(page, context, size);
      await holdAndDrag(page, { x: size.width / 2, y: size.height / 2 });
      const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
      const atTop = Math.round(band.y) <= 1;
      const atBottom = Math.round(band.y + band.height) >= size.height - 1;
      expect(atTop || atBottom).toBe(true);
    });

    test('a band docked once stays docked after a reload', async ({ page, context }) => {
      await openCamera(page, context, size);
      await holdAndDrag(page, { x: size.width * 0.5, y: size.height * 0.8 });
      await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}'))).infoDock).toBe('bottom');
      await page.reload();
      await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
      const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
      expect(Math.round(band.y + band.height)).toBeGreaterThanOrEqual(size.height - 1);
    });
  });
}

test.describe('moving the band in landscape', () => {
  test('while it is held, the band follows the finger up and down only, not sideways', async ({ page, context }) => {
    await openCamera(page, context, { width: 844, height: 390 });
    const before = (await page.getByTestId('stamp-overlay').boundingBox())!;
    const from = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.move(60, 330, { steps: 12 }); // far left, and down
    const during = (await page.getByTestId('stamp-overlay').boundingBox())!;
    await page.mouse.up();
    expect(Math.abs(during.x - before.x)).toBeLessThanOrEqual(1);
    expect(during.y).toBeGreaterThan(before.y + 20);
  });
});
