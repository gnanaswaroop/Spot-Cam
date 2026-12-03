/**
 * Settings: "Tell a friend" shares the website's link (not a photo) through the same share window as the landing page.
 * Where sharing is not available the link is copied, and the page says so.
 */
import { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { SITE } from './helpers';

type Shared = { title?: string; text?: string; url?: string; files?: unknown };

/** Replaces navigator.share (or removes it) and the clipboard, recording what the page sends. */
async function fakeSharing(page: Page, mode: 'works' | 'cancelled' | 'missing') {
  await page.addInitScript((m: string) => {
    const w = window as unknown as { __shared: Shared[]; __copied: string[] };
    w.__shared = [];
    w.__copied = [];
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value:
        m === 'missing'
          ? undefined
          : async (data: Shared) => {
              w.__shared.push(data);
              if (m === 'cancelled') throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
            },
    });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void w.__copied.push(t) } });
  }, mode);
}

const recorded = <K extends '__shared' | '__copied'>(page: Page, key: K) =>
  page.evaluate(k => (window as unknown as Record<string, unknown[]>)[k], key);

const tellFriend = (page: Page) => page.getByRole('button', { name: 'Share this website' });

test.describe('Settings: tell a friend', () => {
  test('has a Tell a friend section with a button that shares the link, not a photo', async ({ page }) => {
    await fakeSharing(page, 'works');
    await page.goto(`${SITE}/settings`);
    await expect(page.getByRole('heading', { name: 'Tell a friend' })).toBeVisible();
    await tellFriend(page).click();

    const shared = (await recorded(page, '__shared')) as Shared[];
    expect(shared).toHaveLength(1);
    expect(shared[0].url).toMatch(/^https?:\/\/.+\/$/);
    expect(shared[0].text).toContain('SpotCam');
    expect(shared[0].files).toBeUndefined();
    expect(await recorded(page, '__copied')).toEqual([]);
  });

  test('where sharing is not available, the link is copied and the page says so', async ({ page }) => {
    await fakeSharing(page, 'missing');
    await page.goto(`${SITE}/settings`);
    await tellFriend(page).click();

    const copied = (await recorded(page, '__copied')) as string[];
    expect(copied).toHaveLength(1);
    expect(copied[0]).toMatch(/^https?:\/\/.+\/$/);
    await expect(page.getByRole('status')).toHaveText('Link copied');
  });

  test('closing the share window says nothing', async ({ page }) => {
    await fakeSharing(page, 'cancelled');
    await page.goto(`${SITE}/settings`);
    await tellFriend(page).click();
    await expect.poll(async () => ((await recorded(page, '__shared')) as unknown[]).length).toBe(1);
    await expect(page.getByRole('status')).toBeEmpty();
    expect(await recorded(page, '__copied')).toEqual([]);
  });
});
