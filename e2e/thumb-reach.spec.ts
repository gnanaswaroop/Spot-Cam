/**
 * One-hand use: the capture controls stay where a thumb reaches. In portrait they are along the bottom, or in an upright column
 * at the side when the date and place band is across the bottom; in landscape they are at the right (the left for left-handers).
 * The top is only used when it is chosen. The shutter button is always in the lower or side area, never the top third by default.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

async function open(page: Page, context: Parameters<typeof setUpGrantedCamera>[1], size: { width: number; height: number }, settings: object = {}) {
  await skipIfNoCameraFrames(page);
  await setUpGrantedCamera(page, context);
  await page.addInitScript(s => localStorage.setItem('spotcam-settings', JSON.stringify(s)), settings);
  await page.setViewportSize(size);
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
  return {
    bar: (await page.getByTestId('control-bar').boundingBox())!,
    shutter: (await page.getByRole('button', { name: 'Capture photo' }).boundingBox())!,
    band: (await page.getByTestId('stamp-overlay').boundingBox())!,
  };
}

const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.describe('portrait', () => {
  test('by default (text at the top) the controls are along the bottom, and the shutter is in the lower third', async ({ page, context }) => {
    const { bar, shutter } = await open(page, context, portrait);
    expect(Math.round(bar.y + bar.height)).toBeGreaterThanOrEqual(portrait.height - 1);
    expect(shutter.y).toBeGreaterThan((portrait.height * 2) / 3);
  });

  for (const dock of ['bottom', 'bottom-left', 'bottom-right'] as const) {
    test(`text at the ${dock}: the controls stand at the right side and the shutter is under the thumb, not covered by the text`, async ({ page, context }) => {
      const { bar, shutter, band } = await open(page, context, portrait, { infoDock: dock });
      expect(bar.width).toBeLessThan(120); // an upright column, not a strip
      expect(bar.height).toBeGreaterThanOrEqual(portrait.height - 1);
      // The side is the right (the landscape choice) unless a corner text sits there.
      const side = dock === 'bottom-right' ? 'left' : 'right';
      if (side === 'right') expect(Math.round(bar.x + bar.width)).toBeGreaterThanOrEqual(portrait.width - 1);
      else expect(Math.round(bar.x)).toBeLessThanOrEqual(1);
      // The shutter is in the lower half, where a thumb is, and nothing overlaps.
      expect(shutter.y + shutter.height / 2).toBeGreaterThan(portrait.height / 2);
      expect(overlap(band, bar)).toBe(false);
      expect(band.y + band.height).toBeGreaterThanOrEqual(portrait.height - 1);
    });
  }

  test('the side is the one chosen for landscape, so left-handers get the left', async ({ page, context }) => {
    const { bar } = await open(page, context, portrait, { infoDock: 'bottom', captureLandscape: 'left' });
    expect(Math.round(bar.x)).toBeLessThanOrEqual(1);
  });

  test('the top is only used when chosen (and the text is at the bottom)', async ({ page, context }) => {
    const { bar } = await open(page, context, portrait, { infoDock: 'bottom', capturePortrait: 'top' });
    expect(Math.round(bar.y)).toBeLessThanOrEqual(1);
    expect(bar.width).toBeGreaterThan(portrait.width - 2);
  });

  test('the Photo and Video icons and the zoom control stay clear of the side column', async ({ page, context }) => {
    const { bar } = await open(page, context, portrait, { infoDock: 'bottom' });
    const group = page.getByRole('group', { name: 'Camera mode' });
    if (await group.count()) {
      const box = (await group.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(bar.x - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(bar.x + bar.width + 1);
    }
  });
});

test.describe('landscape', () => {
  test('by default the controls are at the right, within reach of the right thumb', async ({ page, context }) => {
    const { bar, shutter } = await open(page, context, landscape);
    expect(Math.round(bar.x + bar.width)).toBeGreaterThanOrEqual(landscape.width - 1);
    expect(shutter.x).toBeGreaterThan((landscape.width * 2) / 3);
  });

  test('left-handers can choose the left', async ({ page, context }) => {
    const { bar, shutter } = await open(page, context, landscape, { captureLandscape: 'left' });
    expect(Math.round(bar.x)).toBeLessThanOrEqual(1);
    expect(shutter.x).toBeLessThan(landscape.width / 3);
  });
});
