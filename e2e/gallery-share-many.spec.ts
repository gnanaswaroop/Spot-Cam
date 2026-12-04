/**
 * Gallery: select several photos and videos and share them together, in one share window, as several files.
 */
import { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { SITE, setUpGrantedCamera, takePhotos } from './helpers';

type SharedFile = { name: string; type: string; size: number };
type Shared = { title?: string; text?: string; files: SharedFile[] };

/** Records what the page shares. The fake share window accepts any number of files, like a phone does. */
async function fakeSharing(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared: Shared[] };
    w.__shared = [];
    Object.defineProperty(navigator, 'canShare', {
      configurable: true,
      value: (data?: { files?: File[] }) => Array.isArray(data?.files) && data.files.length > 0,
    });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: { title?: string; text?: string; files?: File[] }) => {
        w.__shared.push({
          title: data.title,
          text: data.text,
          files: (data.files ?? []).map(f => ({ name: f.name, type: f.type, size: f.size })),
        });
      },
    });
  });
}

const shared = (page: Page) => page.evaluate(() => (window as unknown as { __shared: Shared[] }).__shared);
const tile = (page: Page, n: number) => page.getByRole('button', { name: /^(Open|Select) (photo|video) taken/ }).nth(n);

async function openGallerySelecting(page: Page) {
  await page.getByRole('button', { name: 'Open gallery' }).click();
  await expect(page.getByRole('heading', { name: 'Gallery', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Select', exact: true }).click();
}

test.describe('sharing several items from the gallery', () => {
  test('two photos go out in one share window, as two files', async ({ page, context }) => {
    await fakeSharing(page);
    await setUpGrantedCamera(page, context);
    await takePhotos(page, 2);
    await openGallerySelecting(page);
    await tile(page, 0).click();
    await tile(page, 1).click();

    await page.getByRole('button', { name: 'Share selected' }).click();
    await expect.poll(async () => (await shared(page)).length).toBe(1);
    const [share] = await shared(page);
    expect(share.files).toHaveLength(2);
    for (const f of share.files) {
      expect(f.type).toBe('image/jpeg');
      expect(f.size).toBeGreaterThan(0);
    }
    expect(share.text).toBeUndefined(); // no single place or time for a set of files
  });

  test('the share button does nothing and is disabled until something is selected', async ({ page, context }) => {
    await fakeSharing(page);
    await setUpGrantedCamera(page, context);
    await takePhotos(page, 1);
    await openGallerySelecting(page);
    await expect(page.getByRole('button', { name: 'Share selected' })).toBeDisabled();
    await tile(page, 0).click();
    await expect(page.getByRole('button', { name: 'Share selected' })).toBeEnabled();
  });

  test('a photo and a video are shared together', async ({ page, context }) => {
    await page.goto('about:blank');
    const canRecord = await page.evaluate(() => typeof MediaRecorder === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function');
    test.skip(!canRecord, 'This browser build has no MediaRecorder or canvas.captureStream, so it cannot record video');
    await fakeSharing(page);
    await setUpGrantedCamera(page, context);
    await takePhotos(page, 1);
    await page.goto(`${SITE}/cam`);
    await page.getByRole('button', { name: 'Video', exact: true }).click();
    const record = page.getByRole('button', { name: 'Record video' });
    await expect(record).toBeEnabled();
    await record.click();
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Stop recording' }).click();
    await expect(record).toBeVisible();

    await openGallerySelecting(page);
    await page.getByRole('button', { name: 'Select all' }).click();
    await page.getByRole('button', { name: 'Share selected' }).click();
    await expect.poll(async () => (await shared(page)).length).toBe(1);
    const [share] = await shared(page);
    expect(share.files).toHaveLength(2);
    expect(share.files.map(f => f.type.split('/')[0]).sort()).toEqual(['image', 'video']);
  });
});
