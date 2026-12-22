import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, route: string, speed = 'instant') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript((s) => localStorage.setItem('mm.settings', JSON.stringify({ speed: s, botDelay: 0, coach: false })), speed);
  await page.goto(`/#/${route}`);
  return errors;
}
async function fresh(page: Page, hero: string, format: string, start = 'Start empty') {
  const errors = await open(page, 'decks/new');
  await page.locator('.hero', { hasText: hero }).click();
  await page.locator('.hero', { hasText: format }).click();
  await page.getByRole('button', { name: start }).click();
  await expect(page.getByLabel('Deck name')).toHaveValue(hero);
  return errors;
}
const total = (page: Page) => page.locator('.legality > b');
const card = (page: Page, id: string) => page.locator(`.pool-grid [data-card='${id}']`);
const row = (page: Page, id: string) => page.locator(`[data-row='${id}']`);
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('build a deck by mouse, drag and keyboard, then play it', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await fresh(page, 'Drew Blood', 'Memento');
  await expect(page.locator('.legality')).toContainText('Add 20 more cards.');
  await expect(page.getByRole('button', { name: 'Play it now' })).toBeDisabled();

  // Press, drag, keyboard: three ways in.
  await page.locator('.under').getByRole('button', { name: 'Add a Hunger' }).click();
  await expect(row(page, 'hunger')).toBeVisible();
  await card(page, 'dead-weight').scrollIntoViewIfNeeded();
  const from = (await card(page, 'dead-weight').boundingBox())!;
  const to = (await page.locator('.deck-panel').boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 60);
  await page.mouse.down();
  await page.mouse.move(from.x + 80, from.y + 80, { steps: 4 });
  await page.mouse.move(to.x + 100, 400, { steps: 6 });
  await page.mouse.up();
  await expect(row(page, 'dead-weight')).toBeVisible();
  await card(page, 'fade-out').focus();
  await page.keyboard.press('+');
  await expect(total(page)).toHaveText('3');

  // One of each in Memento, and it says so.
  await page.keyboard.press('+');
  await expect(page.locator('.toast')).toHaveText('A Memento deck holds 1 copy of a card at most.');
  await expect(total(page)).toHaveText('3');
  await page.keyboard.press('-');
  await expect(total(page)).toHaveText('2');
  await page.keyboard.press('ArrowRight');
  await expect(card(page, 'fade-out')).not.toBeFocused();

  // The large view flips with the arrows and can add too.
  await page.locator('.pool-grid .card-btn').first().click();
  const title = page.locator('.sheet h2');
  const was = await title.textContent();
  await page.keyboard.press('ArrowRight');
  await expect(title).not.toHaveText(was!);
  await page.keyboard.press('+');
  await expect(total(page)).toHaveText('3');
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet')).toHaveCount(0);

  // Fill it up, and it is there after a reload.
  const add = page.locator(".under button[aria-label^='Add']:not([aria-disabled='true'])");
  for (let n = 3; n < 20; n++) { await add.first().click(); await expect(total(page)).toHaveText(String(n + 1)); }
  await expect(page.locator('.legality')).toContainText('Ready to play.');
  await expect(add).toHaveCount(0);
  await page.reload();
  await expect(total(page)).toHaveText('20');

  await page.getByRole('button', { name: 'Play it now' }).click();
  await expect(page.locator('.deck-pick select').first().locator('option:checked')).toHaveText('Drew Blood');
  await page.getByRole('button', { name: 'Start a duel' }).click();
  await expect(page.locator('.side-me')).toBeVisible();
  const dealt = await page.evaluate(() => (JSON.parse(localStorage.getItem('mm.duel')!) as { cfg: { decks: string[][] } }).cfg.decks[0]!);
  expect(dealt).toHaveLength(20);
  expect(dealt).toContain('dead-weight');
  expect(errors).toEqual([]);
});

test('cards you can’t use explain why, and problems lead to the card', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await open(page, 'decks/import');
  await page.getByLabel('Deck link, code or list').fill('Hero: Drew Blood\n4 Hunger\n1 Charged Orb\n2 Moon Cannon');
  await expect(page.locator('.warning')).toContainText('2 Moon Cannon');
  await page.getByRole('button', { name: 'Save to my decks' }).click();
  await page.getByRole('button', { name: 'Charged Orb is a Zoner card. Drew Blood can use Midrange and Generic cards.' }).click();
  await expect(row(page, 'charged-orb').locator('.row-name')).toBeFocused();
  await page.getByLabel('Take out a Charged Orb').last().click();
  await expect(card(page, 'charged-orb')).toHaveCount(0);
  await page.getByLabel(/can’t use/).check();
  await page.getByLabel('Search cards').fill('Tether Hook');
  await page.locator('.under').getByLabel('Add a Tether Hook').click({ force: true });
  await expect(page.locator('.toast')).toHaveText('Tether Hook only works with Anne Kerr.');
  // Off-element cards are fine, and say what they cost.
  await page.getByLabel('Search cards').fill('Ripple Strike');
  await expect(card(page, 'ripple-strike').locator('..')).toContainText('+1 Startup');
  expect(errors).toEqual([]);
});

test('filters, sorting and an empty result', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await fresh(page, 'Cass Cade', 'Nostalgia');
  const cards = page.locator('.pool-grid > li');
  const all = await cards.count();
  await page.getByRole('button', { name: 'Plasma', exact: true }).click();
  const some = await cards.count();
  expect(some).toBeLessThan(all);
  await page.getByLabel('Keyword').selectOption('Sprung');
  expect(await cards.count()).toBeLessThan(some);
  await page.getByLabel('Search cards').fill('zzz');
  await page.getByRole('button', { name: 'Show every card' }).click();
  await expect(cards).toHaveCount(all);
  await page.getByLabel('Sort by').selectOption('name');
  const names = await page.locator('.pool-grid .name').allTextContents();
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
});

test('copy, rename, delete and undo', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await fresh(page, 'Anne Kerr', 'Memento', 'Start from the ready-made deck');
  await page.getByRole('button', { name: 'Make a copy' }).click();
  await expect(page.getByLabel('Deck name')).toHaveValue('Anne Kerr 2');
  await page.getByLabel('Deck name').fill('Hooks');
  await page.getByRole('button', { name: 'All decks' }).click();
  const mine = page.locator('.shelf').first().locator('li');
  await expect(mine).toHaveCount(2);
  await page.getByLabel('Delete Hooks').click();
  await expect(mine).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(mine).toHaveCount(2);
  await expect(mine.first()).toContainText('Hooks');
});

test('a shared link opens the same deck on another device', async ({ page, browser }, info) => {
  await fresh(page, 'Paul Ariety', 'Nostalgia', 'Start from the ready-made deck');
  const phone = info.project.name === 'phone';
  if (phone) await page.locator('.deck-tab').click();
  await page.getByRole('button', { name: 'Share' }).click();
  const link = await page.getByLabel('Link', { exact: true }).inputValue();
  const other = await browser.newPage();
  await other.goto(link);
  await expect(other.locator('h1')).toHaveText('Paul Ariety');
  await expect(other.locator('main')).toContainText('Found 60 cards');
  await expect(other.locator('main')).toContainText('Ready to play.');
  await other.getByRole('button', { name: 'Save to my decks' }).click();
  await expect(other.locator('.legality > b')).toHaveText('60', { useInnerText: false });
  await other.close();
});

test('building on a phone, by touch', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  const errors = await fresh(page, 'Arielle Salt', 'Nostalgia');
  await noSideways(page);
  await expect(page.locator('.site')).toHaveCSS('flex-wrap', 'nowrap');
  const plus = page.locator(".under button[aria-label^='Add']").first();
  await plus.tap();
  await plus.tap();
  await expect(page.locator('.deck-tab b')).toHaveText('2');
  await page.locator('.deck-tab').tap();
  await expect(page.locator('.deck-panel .rows li')).toHaveCount(1);
  await noSideways(page);
  await page.getByRole('button', { name: 'Test hand' }).tap();
  await expect(page.locator('.sheet .card-btn')).toHaveCount(2);
  await page.locator('.sheet .card-btn').first().tap();
  await page.getByRole('button', { name: 'Next turn' }).tap();
  await expect(page.locator('.sheet .card-btn')).toHaveCount(1);
  await page.getByRole('button', { name: 'Close', exact: true }).tap();
  for (const to of ['decks', 'decks/new', 'decks/import', 'play']) { await page.goto(`/#/${to}`); await noSideways(page); }
  expect(errors).toEqual([]);
});

test('an added card travels, and filtering slides the rest', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 'decks/new', 'normal');
  await page.getByRole('button', { name: 'Start empty' }).click();
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = []);
    addEventListener('animationstart', (e) => (seen as string[]).push(e.animationName), true);
  });
  await page.locator(".under button[aria-label^='Add']").first().click();
  await page.getByLabel('Sort by').selectOption('name');
  await expect.poll(() => page.evaluate(() => ['fly', 'hp-pop', 'reflow'].every((x) => (window as unknown as { seen: string[] }).seen.includes(x)))).toBe(true);
  await expect(page.locator('.fly')).toHaveCount(0);
});
