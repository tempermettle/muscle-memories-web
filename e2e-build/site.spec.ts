import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';

const LIMIT = 300 * 1024;

function watch(page: Page): string[] {
  const wrong: string[] = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('response', (r) => r.status() >= 400 && wrong.push(`${r.status()} ${r.url()}`));
  return wrong;
}

/** Start a duel and let the bot make its first moves. */
async function duel(page: Page) {
  await page.getByLabel('First turn').selectOption('1');
  await page.getByRole('button', { name: 'Start a duel' }).click();
  await expect(page.locator('.side-me')).toBeVisible();
  await expect(page.locator('.action-bar button').first()).toBeEnabled({ timeout: 20_000 });
}

test('runs from inside a folder, and the first load is small', async ({ page }) => {
  const wrong = watch(page);
  let bytes = 0;
  page.on('response', async (r) => { const b = await r.body().catch(() => Buffer.alloc(0)); bytes += r.url().endsWith('.woff2') ? b.length : gzipSync(b).length; });
  await page.goto('./', { waitUntil: 'networkidle' });
  await expect(page.locator('h1')).toHaveText('Muscle Memories');
  // The offline copy is fetched in the background afterwards, so stop counting before the worker's own requests matter.
  expect(bytes).toBeGreaterThan(50 * 1024);
  expect(bytes).toBeLessThan(LIMIT);
  await page.goto('./#/play');
  await duel(page);
  expect(wrong).toEqual([]);
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto('./#/play');
  await page.reload();
  await duel(page);
  await page.goto('./#/decks');
  await expect(page.locator('h1')).toHaveText('Decks');
});

test('embedded, it drops the header and still finds its way home', async ({ page }) => {
  const wrong = watch(page);
  await page.goto('http://localhost:5198/holder');
  const game = page.frameLocator('iframe');
  await expect(game.locator('h1')).toHaveText('Muscle Memories');
  await expect(game.locator('.site')).toHaveCount(0);
  await game.getByRole('button', { name: 'Go straight to a duel' }).click();
  await expect(game.locator('h1')).toHaveText('Play');
  await game.getByRole('button', { name: 'Home' }).click();
  await expect(game.locator('h1')).toHaveText('Muscle Memories');
  await game.getByRole('button', { name: 'Go straight to a duel' }).click();
  await game.getByRole('button', { name: 'Start a duel' }).click();
  await expect(game.locator('.side-me')).toBeVisible();
  expect(wrong).toEqual([]);
});

test('link previews have a title, a line and a picture', async ({ page, request, baseURL }) => {
  await page.goto('./');
  const meta = (p: string) => page.locator(`meta[property='${p}']`).getAttribute('content');
  expect(await meta('og:title')).toBe('Muscle Memories');
  expect(await meta('og:image')).toBe('https://play.example.com/social.png');
  expect((await request.get(`${baseURL}social.png`)).status()).toBe(200);
});
