import { expect, test, type Page } from '@playwright/test';

/** Start from a fixed seed at top speed, and fail on any error the page reports. */
async function open(page: Page, seed: number, settings: Record<string, unknown> = {}, heroes = ['arielle-salt', 'drew-blood'], bot = 'timmy', format = 'memento') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(([s, h, set, b, f]) => {
    if (sessionStorage.getItem('ready')) return;
    sessionStorage.setItem('ready', '1');
    localStorage.setItem('mm.settings', JSON.stringify({ speed: 'instant', botDelay: 0, coach: false, ...(set as object) }));
    localStorage.setItem('mm.duel', JSON.stringify({ cfg: { seed: s, format: f, heroes: h, arena: true }, bot: b, moves: [] }));
  }, [seed, heroes, settings, bot, format] as const);
  await page.goto('/#/play');
  await page.getByRole('button', { name: 'Continue your duel' }).click();
  return errors;
}

const over = (page: Page) => page.getByRole('button', { name: 'Rematch' });
const main = (page: Page) => page.locator('.action-bar .big-btn');

/** One step of play, using only what `press` can do: a click, a tap or the keyboard. */
async function step(page: Page, n: number, press: (sel: string) => Promise<void>, confirm: () => Promise<void>) {
  const sheet = page.locator('.sheet');
  if (await sheet.count()) {
    // Never the same card twice, or picking two would undo itself forever.
    const open = ".sheet-options button, .sheet-cards button:not([disabled]):not([aria-pressed='true'])";
    const option = sheet.locator(open);
    if (await option.count()) {
      await press(open);
      if (!(await sheet.count())) return;
    }
    if (await sheet.locator('.big-btn:not([disabled])').count()) await press('.sheet .big-btn');
    return;
  }
  const title = await page.locator('.action-bar .ab-title').textContent({ timeout: 2000 }).catch(() => '');
  if (/Your turn|Go again/.test(title ?? '')) {
    for (const sel of [".side-me [data-nav='hand']:not(.off)", ".mine .tile.can", ".ability:not([aria-disabled='true'])"]) {
      if ((n + sel.length) % 5 !== 0 && (await page.locator(sel).count())) {
        await press(sel);
        if (await page.locator('.action-bar .big-btn:not([disabled])').count()) await confirm();
        return;
      }
    }
  }
  if (/^Block/.test(title ?? '') && n % 2) await press(".side-me [data-nav='hand']");
  if (/^Set/.test(title ?? '')) {
    if (n % 2) await press(".side-me [data-nav='hand']");
    else return press('.action-bar button');
  }
  if (await main(page).count()) await confirm();
}

async function playOut(page: Page, press: (sel: string) => Promise<void>, confirm: () => Promise<void>) {
  for (let n = 0; n < 900; n++) {
    if (await over(page).count()) return;
    await step(page, n, press, confirm).catch((e: Error) => {
      // The table moved on while we were reaching for something. Try the next step.
      if (!/Timeout|detached|not visible|not stable/i.test(e.message)) throw e;
    });
  }
  throw new Error(`The duel never ended: ${(await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 500)} | sheet: ${await page.locator('.sheet').allInnerTexts()}`);
}

/** Take hits, set nothing and make any choices until it's your turn to act. */
async function toMyTurn(page: Page) {
  for (let n = 0; n < 250; n++) {
    // Look and act in one go, so the table can't move on in between and end your turn by mistake.
    const mine = await page.evaluate(() => {
      const click = (sel: string) => document.querySelector<HTMLElement>(sel)?.click();
      if (document.querySelector('.sheet')) {
        click('.sheet-options button, .sheet-cards button:not([disabled])');
        setTimeout(() => click('.sheet .big-btn:not([disabled])'), 20);
        return false;
      }
      if (document.querySelector('.action-bar .ab-title')?.textContent === 'Your turn') return true;
      click('.action-bar button');
      return false;
    });
    if (mine) return;
    await page.waitForTimeout(60);
  }
  throw new Error(`It was never your turn: ${await page.locator('main').innerText()}`);
}

test('a full duel with only a mouse', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await open(page, 11);
  const press = (sel: string) => page.locator(sel).first().click({ timeout: 800, position: { x: 12, y: 20 } });
  await playOut(page, press, () => press('.action-bar .big-btn'));
  await expect(over(page)).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [name, hero, where] of [['Anne Kerr', 'anne-kerr', 'desktop'], ['Art Tillery', 'art-tillery', 'desktop'], ['Art Tillery', 'art-tillery', 'phone'], ['Paul Ariety', 'paul-ariety', 'desktop'], ['Paul Ariety', 'paul-ariety', 'phone'], ['Brie Auche', 'brie-auche', 'desktop'], ['Brie Auche', 'brie-auche', 'phone'], ['Cass Cade', 'cass-cade', 'desktop'], ['Cass Cade', 'cass-cade', 'phone']] as const) test(`a full ${name} mirror on a ${where}`, async ({ page }, info) => {
  test.skip(info.project.name !== where);
  const errors = await open(page, 11, {}, [hero, hero], 'johnny');
  const press = (sel: string) => page.locator(sel).first().click({ timeout: 800, position: { x: 12, y: 20 } });
  await playOut(page, press, () => press('.action-bar .big-btn'));
  await expect(over(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('a full Instinct duel', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await open(page, 15, {}, ['anne-kerr', 'brie-auche'], 'johnny', 'instinct');
  const press = (sel: string) => page.locator(sel).first().click({ timeout: 800, position: { x: 12, y: 20 } });
  await playOut(page, press, () => press('.action-bar .big-btn'));
  await expect(over(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('a hand of seven stays clear of your powers', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 3, {}, ['art-tillery', 'drew-blood'], 'timmy', 'instinct');
  await expect(page.locator('.side-me .fan-slot')).toHaveCount(7);
  await page.waitForTimeout(600);
  const gap = await page.evaluate(() => {
    const edge = (sel: string, side: 'left' | 'right') => [...document.querySelectorAll(sel)].map((x) => x.getBoundingClientRect()[side]);
    return Math.min(...edge('.side-me .fan-slot', 'left')) - Math.max(...edge('.side-me .ability', 'right'));
  });
  expect(gap).toBeGreaterThan(0);
});

test('a full Nostalgia duel', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await open(page, 14, {}, ['cass-cade', 'art-tillery'], 'spike', 'nostalgia');
  const press = (sel: string) => page.locator(sel).first().click({ timeout: 800, position: { x: 12, y: 20 } });
  await playOut(page, press, () => press('.action-bar .big-btn'));
  await expect(over(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('a full duel with only touch, never scrolling sideways', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  const errors = await open(page, 12);
  const press = (sel: string) => page.locator(sel).first().tap({ timeout: 800, position: { x: 10, y: 14 } });
  await playOut(page, press, () => press('.action-bar .big-btn'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('a full duel with only the keyboard', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await open(page, 13, {}, ['drew-blood', 'arielle-salt']);
  const focus = async (sel: string) => page.locator(sel).first().focus({ timeout: 800 });
  await playOut(page, async (sel) => { await focus(sel); await page.keyboard.press('Enter'); }, () => page.keyboard.press('Space'));
  expect(errors).toEqual([]);
});

test('arrow keys walk the hand, Escape cancels, U takes it back', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 1, { windows: 'never' });
  await toMyTurn(page);
  const uid = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.uid);
  await page.keyboard.press('ArrowDown');
  const first = await uid();
  await page.keyboard.press('ArrowRight');
  expect(await uid()).not.toBe(first);
  await page.keyboard.press('ArrowLeft');
  expect(await uid()).toBe(first);
  const playable = page.locator(".side-me [data-nav='hand']:not(.off)").first();
  await playable.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  const before = await page.locator(".side-me [data-nav='hand']").count();
  await playable.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(page.locator('.st-entry')).not.toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('u');
  await expect(page.locator(".side-me [data-nav='hand']")).toHaveCount(before);
});

test('P sets nothing in the End step', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 1, { windows: 'never' });
  await toMyTurn(page);
  await page.keyboard.press('Space');
  await expect(page.locator('.action-bar .ab-title')).toHaveText('Set a card?');
  await page.keyboard.press('Space'); // Nothing is picked, so there is nothing to confirm.
  await expect(page.locator('.action-bar .ab-title')).toHaveText('Set a card?');
  await page.keyboard.press('p');
  await expect(page.locator('.action-bar .ab-title')).not.toHaveText('Set a card?');
});

test('drag a card to the stage, with labels on the targets, and Escape cancels', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 1, { windows: 'never' });
  await toMyTurn(page);
  const card = page.locator(".side-me [data-nav='hand']:not(.off)").first();
  const from = (await card.boundingBox())!;
  const to = (await page.locator('.exchange').boundingBox())!;
  await page.mouse.move(from.x + from.width * 0.35, from.y + from.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width * 0.5, from.y - 20, { steps: 4 });
  await expect(page.locator('.drag-ghost')).toHaveCount(1);
  await expect(page.locator('.dz.ok')).toHaveAttribute('data-drop', 'stage');
  await page.keyboard.press('Escape');
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await page.mouse.up();
  await page.mouse.move(from.x + from.width * 0.35, from.y + from.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await expect(page.locator('.dz.over')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  // Dropping picks the card and fills in how to pay, or plays it at once if it's free.
  await expect(page.locator('.action-bar .ab-title')).not.toHaveText('Your turn');
});

test('a card you can\'t use says why', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 1, { windows: 'never' });
  await toMyTurn(page);
  await page.locator(".side-me [data-nav='hand'].off").first().click({ position: { x: 12, y: 20 } });
  await expect(page.locator('.toast')).toContainText('Why not:');
});

test('a refresh brings the duel back', async ({ page }) => {
  await open(page, 3, { windows: 'never' });
  await expect(main(page)).toBeVisible();
  while (!/Your turn/.test((await page.locator('.action-bar .ab-title').textContent()) ?? '')) await main(page).click();
  await main(page).click();
  await page.waitForTimeout(400);
  const look = () => page.evaluate(() => [...document.querySelectorAll('.portrait-hp, .pile-n, .zone-head b')].map((e) => e.textContent).join(','));
  const before = await look();
  await page.goto('/#/play');
  await page.reload();
  await page.getByRole('button', { name: 'Continue your duel' }).click();
  await expect.poll(look).toBe(before);
});

test('reduced motion keeps every message and drops the travel', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 1, { speed: 'normal' });
  await page.waitForTimeout(100);
  const banner = page.locator('.turn-banner');
  if (await banner.count()) expect(await banner.evaluate((e) => getComputedStyle(e).animationName)).toBe('appear');
  expect(await page.locator('.fan-slot > *').first().evaluate((e) => parseFloat(getComputedStyle(e).animationDuration))).toBeLessThan(0.001);
});

for (const bot of ['johnny', 'spike']) {
  test(`${bot} thinks in a worker, and the page stays smooth`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    const errors = await open(page, 21, { windows: 'never' }, ['drew-blood', 'arielle-salt'], bot);
    await expect(page.locator('.side-opp .portrait-name .pill')).toHaveText(new RegExp(bot, 'i'));
    // Note the longest stretch the page itself was busy while a few dozen moves go by.
    await page.evaluate(() => {
      const w = window as unknown as { worst: number };
      w.worst = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { w.worst = Math.max(w.worst, e.duration); })).observe({ type: 'longtask' });
    });
    const press = (sel: string) => page.locator(sel).first().click({ timeout: 800, position: { x: 12, y: 20 } });
    for (let n = 0; n < 40 && !(await over(page).count()); n++) await step(page, n, press, () => press('.action-bar .big-btn')).catch(() => {});
    expect(page.workers().length).toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as unknown as { worst: number }).worst)).toBeLessThan(120);
    expect(errors).toEqual([]);
  });
}

test('picking or pointing at a card never hides the rest of your hand', async ({ page }, info) => {
  const errors = await open(page, 8);
  await expect(page.locator('.action-bar')).toBeVisible();
  await expect(page.locator('.ab-title')).toContainText('Block');
  const cards = page.locator(".side-me [data-nav='hand']");
  /** For each card, the widest stretch where a tap would land on it. */
  const room = () => page.locator('.side-me .fan-slot').evaluateAll((slots) => slots.map((s) => {
    const r = s.getBoundingClientRect();
    let best = 0;
    for (let x = r.left, run = 0; x < r.right; x++) {
      run = document.elementFromPoint(x, r.top + r.height * 0.3)?.closest('.fan-slot') === s ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  }));
  const settle = () => page.waitForTimeout(250);
  const total = await cards.count();
  for (const i of [1, 3]) {
    await cards.nth(i).click({ position: { x: 12, y: 40 } });
    await expect(page.locator('.side-me .fan-slot.raised').last()).toBeVisible();
    await settle();
    expect(Math.min(...(await room())), `after picking card ${i + 1}`).toBeGreaterThan(36);
  }
  if (info.project.name === 'desktop') {
    const pointed = () => page.evaluate(() => [...document.querySelectorAll('.side-me .fan-slot')].findIndex((s) => s.matches(':hover')));
    const fan = await page.evaluate(() => { const s = [...document.querySelectorAll('.side-me .fan-slot')].map((x) => x.getBoundingClientRect()); return { left: s[0]!.left, right: s.at(-1)!.right, y: s[0]!.top + 50 }; });
    const seen = new Set<number>();
    for (let x = fan.left + 4; x < fan.right - 4; x += 14) {
      await page.mouse.move(x, fan.y);
      await settle();
      const at = await pointed();
      if (at < 0) continue;
      seen.add(at);
      // Holding still must hold the same card, not flicker between two.
      for (let k = 0; k < 4; k++) { await page.waitForTimeout(30); expect(await pointed(), `holding still at ${Math.round(x)}`).toBe(at); }
      expect(Math.min(...(await room())), `pointing at card ${at + 1}`).toBeGreaterThan(36);
      const gap = await page.evaluate(() => document.querySelector('.action-bar')!.getBoundingClientRect().left - document.querySelector('.side-me .fan-slot:last-of-type')!.getBoundingClientRect().right);
      expect(gap, 'the prompt stays clear').toBeGreaterThan(-4);
    }
    expect(seen.size, 'every card can be pointed at in one sweep').toBe(total);
  }
  expect(errors).toEqual([]);
});

test('on a small phone, the prompt, its button and your hand are always on screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.setViewportSize({ width: 360, height: 640 });
  const errors = await open(page, 8);
  const press = (sel: string) => page.locator(sel).first().tap({ timeout: 800, position: { x: 10, y: 14 } });
  await expect(page.locator('.dock')).toBeVisible();
  let looks = 0;
  for (let n = 0; n < 60 && !(await over(page).count()); n++) {
    const s = await page.evaluate(() => {
      const box = (q: string) => document.querySelector(q)?.getBoundingClientRect();
      const [dock, card, title, button, attack] = ['.dock', '.side-me .fan-slot', '.dock .ab-title', '.dock .big-btn', '.xc-card'].map(box);
      return { sheet: Boolean(document.querySelector('.sheet')), dock: dock!.top, end: dock!.bottom, title: title!.top, wide: box('.action-bar')!.width, card: card?.top, button: button && [button.top, button.bottom], attack: attack?.top, blocking: /^Block/.test(document.querySelector('.dock .ab-title')!.textContent!) };
    });
    if (!s.sheet) {
      looks++;
      expect(Math.round(s.end)).toBeLessThanOrEqual(640);
      expect(s.title).toBeGreaterThan(s.dock);
      expect(s.wide).toBeGreaterThan(330);
      if (s.card) expect(s.card).toBeLessThan(560);
      if (s.button) { expect(s.button[0]).toBeGreaterThan(s.dock); expect(s.button[1]).toBeLessThan(640); }
      if (s.blocking) {
        // The page scrolls to a new attack just after it appears, so give that a moment.
        const top = () => page.evaluate(() => document.querySelector('.xc-card')?.getBoundingClientRect().top ?? -1);
        await expect.poll(top, { timeout: 1500 }).toBeLessThan(s.dock - 60);
        expect(await top()).toBeGreaterThanOrEqual(0);
      }
    }
    await step(page, n, press, () => press('.action-bar .big-btn')).catch((e: Error) => { if (!/Timeout|detached|not visible|not stable/i.test(e.message)) throw e; });
  }
  expect(looks).toBeGreaterThan(5); // A quick loss can end it early.
  expect(errors).toEqual([]);
});

test('watching two bots: pause, step, back, skip, and your own duel is safe', async ({ page }) => {
  const errors = await open(page, 12, { pace: 'fast', speed: 'fast' });
  await expect(page.locator('.dock')).toBeAttached();
  await page.goto('/#/play/watch');
  await page.getByRole('button', { name: 'Watch the duel' }).click();
  const bar = page.locator('.action-bar');
  const lines = () => page.locator('.menu button', { hasText: 'Log' }).click().then(async () => { const n = await page.locator('.log-list li').count(); await page.keyboard.press('Escape'); return n; });
  await expect(page.locator('.side-opp .fan.open .card-btn').first()).toBeVisible();
  await bar.getByRole('button', { name: 'Pause' }).click();
  await expect(bar).toContainText('Paused.');
  const before = await lines();
  await page.waitForTimeout(900);
  expect(await lines(), 'nothing moves while paused').toBe(before);
  for (let i = 0; i < 6; i++) { await bar.getByRole('button', { name: 'Step' }).click(); await page.waitForTimeout(250); }
  const after = await lines();
  expect(after).toBeGreaterThan(before);
  for (let i = 0; i < 3; i++) await bar.getByRole('button', { name: 'Back' }).click();
  expect(await lines()).toBeLessThan(after);
  await bar.getByRole('button', { name: 'Skip to end' }).click();
  await expect(page.getByRole('button', { name: 'Watch another' })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.sheet')).not.toContainText(/\byou\b/i);
  await expect(page.locator('.callout, .floater')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Watch another' }).click();
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.goto('/#/play');
  await expect(page.getByRole('button', { name: 'Continue your duel' })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [hero, foe] of [['arielle-salt', 'drew-blood'], ['drew-blood', 'brie-auche']] as const) test(`the table holds still through a duel: ${hero}`, async ({ page }) => {
  await open(page, 12, { coach: true }, [hero, foe]);
  const seen = await page.evaluate(async () => {
    const out: Record<string, string[]> = {};
    let looks = 0;
    const nap = () => new Promise((r) => setTimeout(r, 16));
    const click = (sel: string, n = 0) => { const all = document.querySelectorAll<HTMLElement>(sel); all[n % all.length]?.click(); return all.length > 0; };
    const look = () => {
      if (document.querySelector('.sheet')) return;
      looks++;
      const add = (k: string, x: string) => { if (!(out[k] ??= []).includes(x)) out[k]!.push(x); };
      for (const q of ['.side-opp', '.zones.theirs', '.stage', '.zones.mine', '.me-left', '.abilities']) {
        const r = document.querySelector(q)!.getBoundingClientRect();
        add(q, `${Math.round(r.top + scrollY)}+${Math.round(r.height)}`);
      }
      for (const q of ['.me-right', '.dz-fan']) add(q, String(Math.round(document.querySelector(q)!.getBoundingClientRect().height)));
      add('page', String(document.documentElement.scrollHeight));
    };
    for (let n = 0; n < 400; n++) {
      await nap();
      look();
      const sheet = document.querySelector('.sheet')?.textContent;
      if (sheet?.includes('Rematch')) break;
      if (sheet) { if (sheet.includes('Hold on')) click('.sheet-foot button'); else { click(".sheet-options button, .sheet-cards button:not([disabled]):not([aria-pressed='true'])", n); await nap(); click('.sheet .big-btn:not([disabled])'); } continue; }
      if (/Your turn|Go again|^Block/.test(document.querySelector('.ab-title')!.textContent!) && n % 4) { click(".side-me [data-nav='hand']:not(.off)", n); await nap(); look(); }
      if (!click('.action-bar .big-btn:not([disabled])')) click('.ab-buttons button');
    }
    return { out, looks };
  });
  expect(seen.looks).toBeGreaterThan(8);
  for (const [part, sizes] of Object.entries(seen.out)) expect(sizes, part).toHaveLength(1);
});
