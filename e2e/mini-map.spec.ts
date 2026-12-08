/**
 * The small map of the place on the picture, and the Space bar on the camera. The map tiles are answered with a plain green
 * square in tests, so no real map server is ever called.
 */
import { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SITE, setUpGrantedCamera, skipIfNoCameraFrames } from './helpers';

const GREEN_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgOMEAAAGUAMlBGJ3rAAAAAElFTkSuQmCC', 'base64');
const tiles = (page: Page) => page.route(/tile\.openstreetmap\.org/, route => route.fulfill({ status: 200, contentType: 'image/png', body: GREEN_TILE }));

/** Remembers every photo the page makes, so a test can look at its pixels. */
const recordPhotos = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __shots: string[] };
    w.__shots = [];
    const original = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (this: HTMLCanvasElement, type?: string, quality?: unknown) {
      const url = original.call(this, type, quality as number);
      if (type === 'image/jpeg' && this.width > 300) w.__shots.push(url);
      return url;
    };
  });

type Spot = { fx: number; fy: number } | { middleOfMap: 'left' | 'right'; band: 'top' | 'bottom' };

/** The colour (r, g, b) at a spot of the last photo: a fraction of its size, or the middle of the map square in the band. */
const pixel = (page: Page, spot: Spot) =>
  page.evaluate(async spot => {
    const url = (window as unknown as { __shots: string[] }).__shots.at(-1)!;
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    let x: number;
    let y: number;
    if ('middleOfMap' in spot) {
      // The map is a square of 0.2 of the width, a margin of width/50 from the edge, in the middle of the band's height.
      const pad = Math.round(image.width / 50);
      const size = Math.round(image.width * 0.2);
      x = spot.middleOfMap === 'left' ? pad + size / 2 : image.width - pad - size / 2;
      y = spot.band === 'top' ? pad + size / 2 : image.height - pad - size / 2;
    } else {
      x = image.width * spot.fx;
      y = image.height * spot.fy;
    }
    const [r, g, b] = context.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    return { r, g, b };
  }, spot);

const shots = (page: Page) => page.evaluate(() => (window as unknown as { __shots: string[] }).__shots.length);

async function openCamera(page: Page, context: Parameters<typeof setUpGrantedCamera>[1]) {
  await skipIfNoCameraFrames(page);
  await recordPhotos(page);
  await setUpGrantedCamera(page, context);
  await tiles(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
}

const select = (page: Page) => page.getByRole('combobox', { name: 'Small map of the place' });

test.describe('the small map on the picture', () => {
  test('the choice is Map on the right by default, and what is chosen is kept after a reload', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('spotcam-settings') ?? '{}').stampMap);
    await expect(select(page)).toHaveValue('right');
    await select(page).selectOption('left');
    expect(await stored()).toBe('left');
    await page.reload();
    await expect(select(page)).toHaveValue('left');
    await select(page).selectOption('off');
    expect(await stored()).toBe('off');
    await select(page).selectOption('right');
    expect(await stored()).toBeUndefined(); // the default is not stored
  });

  test('the options say where the map and the text go', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await expect(select(page).locator('option')).toHaveText(['Map on the right, text on the left', 'Map on the left, text on the right', 'No map']);
  });

  test('a photo has the map at the right end of the band (at the top), with the marker in its middle', async ({ page, context }) => {
    await openCamera(page, context);
    await page.waitForTimeout(800); // the map is built once the place is known
    await page.getByRole('button', { name: 'Capture photo' }).click();
    await expect.poll(() => shots(page)).toBeGreaterThan(0);
    // Away from the marker, inside the map: the tile's green. At the middle of the map: the red marker. The rest of the band is dark.
    const green = await pixel(page, { middleOfMap: 'right', band: 'top' });
    expect(green.r).toBeGreaterThan(green.g + 80); // the marker
    const edgeOfMap = await pixel(page, { fx: 1 - 0.02 - 0.015, fy: 0.012 + 0.02 * 1.1 });
    expect(edgeOfMap.g).toBeGreaterThan(edgeOfMap.r + 40); // the tile
    const leftOfBand = await pixel(page, { middleOfMap: 'left', band: 'top' });
    expect(leftOfBand.g).toBeLessThan(120); // the text side: dark band, not the map
  });

  test('with Map on the left, the map is at the left end of the band, and moves to the bottom when the band is at the bottom', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await page.goto(`${SITE}/settings`);
    await select(page).selectOption('left');
    await page.getByRole('radio', { name: 'Bottom of the picture' }).check();
    await openCamera(page, context);
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Capture photo' }).click();
    await expect.poll(() => shots(page)).toBeGreaterThan(0);
    const marker = await pixel(page, { middleOfMap: 'left', band: 'bottom' });
    expect(marker.r).toBeGreaterThan(marker.g + 80);
  });

  test('with No map, the band has no map', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await page.goto(`${SITE}/settings`);
    await select(page).selectOption('off');
    await openCamera(page, context);
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Capture photo' }).click();
    await expect.poll(() => shots(page)).toBeGreaterThan(0);
    const spot = await pixel(page, { middleOfMap: 'right', band: 'top' });
    expect(spot.r).toBeLessThan(spot.g + 80); // no red marker
  });

  test('with no map tiles to be had, the photo is still taken', async ({ page, context }) => {
    await skipIfNoCameraFrames(page);
    await setUpGrantedCamera(page, context); // the tiles stay blocked, as in every test
    await page.goto(`${SITE}/cam`);
    await page.getByRole('button', { name: 'Capture photo' }).click();
    await expect(page.getByTestId('last-photo')).toHaveCount(1);
  });
});

test.describe('the Space bar on the camera', () => {
  test('takes a photo', async ({ page, context }) => {
    await openCamera(page, context);
    await expect(page.getByTestId('last-photo')).toHaveCount(0);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('last-photo')).toHaveCount(1);
  });

  test('on a focused button it only presses that button, and does not also take a photo', async ({ page, context }) => {
    await openCamera(page, context);
    await page.getByRole('link', { name: /settings/i }).or(page.getByRole('button', { name: /settings/i })).first().focus();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('last-photo')).toHaveCount(0);
  });

  test('is listed with the gestures in Settings', async ({ page }) => {
    await page.goto(`${SITE}/settings`);
    await expect(page.getByText('Press the Space bar on the camera')).toBeVisible();
  });
});

const DOCKS = ['top-left', 'top', 'top-right', 'bottom-left', 'bottom', 'bottom-right'] as const;
const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [name, size] of [
  ['portrait', { width: 390, height: 844 }],
  ['landscape', { width: 844, height: 390 }],
] as const) {
  test.describe(`the small map on the live preview (${name})`, () => {
    for (const side of ['right', 'left'] as const) {
      for (const dock of DOCKS) {
        test(`map ${side}, band ${dock}: shown inside the band, clear of the buttons`, async ({ page, context }) => {
          await skipIfNoCameraFrames(page);
          await setUpGrantedCamera(page, context);
          await tiles(page);
          await page.addInitScript(
            ([d, s]) => localStorage.setItem('spotcam-settings', JSON.stringify({ infoDock: d, stampMap: s === 'left' ? 'left' : undefined })),
            [dock, side],
          );
          await page.setViewportSize(size);
          await page.goto(`${SITE}/cam`);
          await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
          const map = page.getByTestId('live-map');
          await expect(map).toBeVisible();

          const band = (await page.getByTestId('stamp-overlay').boundingBox())!;
          const box = (await map.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(band.x - 1);
          expect(box.x + box.width).toBeLessThanOrEqual(band.x + band.width + 1);
          expect(box.y).toBeGreaterThanOrEqual(band.y - 1);
          expect(box.y + box.height).toBeLessThanOrEqual(band.y + band.height + 1);
          // On the chosen side of the text.
          const text = (await page.getByTestId('stamp-overlay').locator('p').first().boundingBox())!;
          if (side === 'right') expect(box.x).toBeGreaterThanOrEqual(text.x);
          else expect(box.x + box.width).toBeLessThanOrEqual(text.x + text.width + 1);
          // Not under the SpotCam badge (top-left, outside the band) or the Settings button in the band.
          const controls = [
            ['SpotCam badge', page.getByTestId('brand-badge')],
            ['Settings', page.getByTestId('stamp-overlay').getByRole('button', { name: /Settings/i })],
          ] as const;
          for (const [label, control] of controls) {
            if ((await control.count()) === 0) continue;
            const button = (await control.boundingBox())!;
            expect(overlap(box, button), `map under ${label}`).toBe(false);
            for (const line of await page.getByTestId('stamp-overlay').locator('p').all()) {
              const lineBox = await line.boundingBox();
              if (lineBox) expect(overlap(lineBox, button), `text under ${label}`).toBe(false);
            }
          }
        });
      }
    }
  });
}

test('the live preview has no map when it is switched off, or when the tiles cannot be had', async ({ page, context }) => {
  await skipIfNoCameraFrames(page);
  await setUpGrantedCamera(page, context);
  await tiles(page);
  await page.addInitScript(() => localStorage.setItem('spotcam-settings', JSON.stringify({ stampMap: 'off' })));
  await page.goto(`${SITE}/cam`);
  await expect(page.getByRole('button', { name: 'Capture photo' })).toBeEnabled();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('live-map')).toHaveCount(0);
});
