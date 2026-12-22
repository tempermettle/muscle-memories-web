import { expect, test, type Locator, type Page } from '@playwright/test';
import { LESSONS } from '../src/learn/lessons';
import type { Act, Lesson } from '../src/learn/types';

async function open(page: Page, route: string, settings: Record<string, unknown> = {}) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript((set) => localStorage.setItem('mm.settings', JSON.stringify({ speed: 'instant', botDelay: 0, ...set })), settings);
  await page.goto(`/#/${route}`);
  return errors;
}

/** Say what was on screen when a test fails: a stalled lesson is hard to read from a selector. */
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  const seen = await page.evaluate(() => ['.coach p', '.sheet', '.ab-title', '.action-bar'].map((q) => `${q}: ${(document.querySelector(q) as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').slice(0, 200) ?? '-'}`)).catch(() => []);
  console.log(`STALLED ${info.title}\n  ${seen.join('\n  ')}`);
});

/** Move off the last card first: a lifted card covers its neighbour, as it would for a person. */
async function tap(page: Page, l: Locator) {
  if (page.viewportSize()!.width > 640) await page.mouse.move(4, 400);
  // A phone's hand is packed tighter, so the left edge is the part you can see.
  const packed = page.viewportSize()!.width <= 640 && (await l.getAttribute('data-nav')) === 'hand';
  await l.click({ timeout: 2500, position: packed ? { x: 12, y: 20 } : undefined });
}
const card = (page: Page, id: string, from = 'hand') => page.locator(`[data-nav='${from}'][data-card='${id}']`).first();
const confirm = (page: Page) => page.locator('.action-bar .big-btn');

/** Do one written move with clicks. */
async function act(page: Page, a: Act) {
  if ('play' in a || 'memory' in a) {
    const id = 'play' in a ? a.play : a.memory;
    await tap(page, card(page, id, 'play' in a ? (a.from ?? 'hand') : 'memory'));
    // The suggested payment may differ from the written one, so tap until it matches.
    for (let n = 0; n < 6 && a.pitch; n++) {
      const got = await page.locator('.card-btn.pitch').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.card!));
      const missing = a.pitch.find((x) => !got.includes(x));
      if (!missing) break;
      await tap(page, card(page, missing));
    }
    if ('at' in a && a.at) await tap(page, card(page, a.at, 'wall'));
    await confirm(page).click();
  } else if ('minion' in a) {
    await tap(page, card(page, a.minion, 'wall'));
    await confirm(page).click();
  } else if ('block' in a) {
    for (const id of a.block) await tap(page, (await card(page, id).count()) ? card(page, id) : card(page, id, 'wall'));
    await confirm(page).click();
  } else if ('chain' in a) {
    await page.locator('.action-bar button', { hasText: a.into ? /^Into/ : 'Chain Link' }).click();
    await confirm(page).click();
  } else if ('end' in a) await page.getByRole('button', { name: 'End turn' }).click();
  else if ('set' in a) {
    await tap(page, card(page, a.set!));
    await confirm(page).click();
  } else if ('ability' in a || 'super' in a) {
    const name = ('ability' in a ? a.ability : a.super).replace(/-/g, ' ');
    await page.locator('.ability').filter({ has: page.locator('b', { hasText: new RegExp(name, 'i') }) }).click();
    const pitch = 'ability' in a ? a.pitch?.[0] : undefined;
    if (pitch && !(await page.locator(`.card-btn.pitch[data-card='${pitch}']`).count())) await tap(page, card(page, pitch));
    const want = a.wall ?? [];
    for (let n = 0; n < 6; n++) {
      const on = page.locator(".mine [data-nav='wall'].paying");
      const got = await on.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.card!));
      const extra = got.find((x) => !want.includes(x));
      const missing = want.find((x) => !got.includes(x));
      if (!extra && !missing) break;
      await tap(page, card(page, (missing ?? extra)!, 'wall'));
    }
    // A free ability happens at the first tap.
    if (await page.locator('.ability.armed').count()) await confirm(page).click();
  } else if ('choose' in a && /^\d$/.test(a.choose[0] ?? '')) { // How many, not which card.
    await page.locator('.sheet-options button', { hasText: a.choose[0]! }).click();
  } else if ('choose' in a) {
    for (const id of a.choose) await page.locator(`.sheet-cards [data-card='${id}']`).first().click();
    await page.locator('.sheet .big-btn').click();
  }
}

async function finishLesson(page: Page, l: Lesson) {
  for (const scene of l.scenes!) {
    const todo = [...scene.solve];
    for (const step of scene.steps) {
      if ('tap' in step) {
        await page.locator(`.tap-card [data-part='${step.tap}']`).first().click();
        await page.locator('.sheet .big-btn').click();
      } else if ('say' in step) await page.locator('.coach .big-btn', { hasText: 'Next' }).click();
      else {
        // Do written moves until the lesson moves on.
        const key = await page.locator('.coach p').textContent({ timeout: 500 }).catch(() => null);
        for (let n = 0; n < 40; n++) {
          await page.waitForTimeout(60);
          const sheet = await page.locator('.sheet h2').textContent({ timeout: 1 }).catch(() => null);
          if (sheet === 'Got it') break;
          if ((await page.locator('.coach p').textContent({ timeout: 300 }).catch(() => null)) !== key) break;
          if (sheet && todo[0] && 'choose' in todo[0]) { await act(page, todo.shift()!); continue; }
          if (sheet) { await page.locator('.sheet .big-btn, .sheet-cards button').first().click(); continue; }
          const title = await page.locator('.action-bar .ab-title').textContent();
          const next = todo[0];
          const mine = /Your turn|Go again|^Block|^Set/.test(title ?? '');
          const answering = /^Add to|^Answer/.test(title ?? '');
          if (next && (mine || (answering && ('play' in next || 'memory' in next)))) await act(page, todo.shift()!);
          else if (answering) await confirm(page).click();
        }
      }
    }
  }
  await expect(page.locator('.sheet h2')).toHaveText('Got it');
}

for (const l of LESSONS.filter((x) => x.scenes)) {
  test(`lesson: ${l.title}`, async ({ page }, info) => {
    // Half on a phone, half on a desktop, and the first real lesson on both.
    test.skip(l.id !== 'block' && (LESSONS.indexOf(l) % 2 === 0) !== (info.project.name === 'phone'));
    const errors = await open(page, `learn/${l.id}`);
    await finishLesson(page, l);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mm.learn')!).done)).toHaveProperty(l.id);
  });
}

test('a new visitor sees one way in, and lands in the first lesson', async ({ page }) => {
  await open(page, '');
  await expect(page.locator('main .big-btn')).toHaveCount(1);
  await page.getByRole('button', { name: 'Play your first duel' }).click();
  await expect(page.locator('.coach')).toContainText('Gale Strike');
  await finishLesson(page, LESSONS[0]!);
  await page.locator('.sheet .big-btn').click();
  await expect(page).toHaveURL(new RegExp(LESSONS[1]!.id));
});

test('a mistake explains itself and offers another go', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 'learn/block');
  await page.locator('.coach .big-btn').click();
  await page.locator('.coach .big-btn').click();
  await confirm(page).click(); // Take it all.
  await expect(page.locator('.coach')).toContainText('Some of it got through');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.coach')).toContainText('An attack is coming');
});

/** Play on with the first attack that can be paid for, one decision a pass, until the sheet called `end` shows. */
async function playOut(page: Page, end: RegExp) {
  const sheet = page.locator('.sheet h2');
  const go = page.locator('.action-bar .big-btn:enabled');
  const met = new Set<string>();
  for (let n = 0; n < 1500; n++) {
    const asked = await sheet.textContent({ timeout: 1 }).catch(() => null);
    if (asked) met.add(asked);
    if (asked && end.test(asked)) return met;
    if (asked) {
      const ok = page.locator('.sheet .big-btn:enabled');
      await ((await ok.count()) ? ok : page.locator('.sheet-cards button')).first().click({ timeout: 500 }).catch(() => {});
      continue;
    }
    if (await page.locator('.ab-tip').count()) met.add('tip');
    // The other side can answer at once, so a second click could land on the next decision.
    const title = (await page.locator('.action-bar .ab-title').textContent({ timeout: 500 }).catch(() => null)) ?? '';
    const attack = page.locator(".side-me [data-nav='hand']:not(.off)[aria-label*='Attack Action']");
    if (/^(Set|Add to|Answer)/.test(title)) await page.keyboard.press('p');
    else if (title === 'Your turn' && (await attack.count())) {
      await tap(page, attack.first()).catch(() => {});
      await go.click({ timeout: 500 }).catch(() => {});
    } else if (/^(Your turn|Go again|Block)/.test(title)) await go.click({ timeout: 500 }).catch(() => {});
    else if (/ is (ending|starting)$/.test(title)) await page.keyboard.press('p');
  }
  return met;
}

test('graduation runs a whole duel against the dummy', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await open(page, 'learn/graduation-1');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await playOut(page, /You graduated/);
  await expect(page.locator('.sheet h2')).toHaveText('You graduated');
  expect(errors).toEqual([]);
});

test('a coached duel speaks up, and ends in a review', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await open(page, 'play', { coach: true });
  await page.getByRole('button', { name: 'Start a duel' }).click();
  const met = await playOut(page, /^(You win|A draw|.* wins)$/);
  // Never blocking and never setting, so the coach has something to say.
  expect([...met].some((x) => x === 'tip' || x === 'Hold on')).toBe(true);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.sheet h2')).toHaveText('Turning points');
  await expect(page.locator('.sheet .point').first()).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Rematch' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('all seven heroes are listed, starting with Arielle', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 'play');
  const mine = page.locator('fieldset', { hasText: 'Your hero' }).locator('.hero');
  await expect(mine).toHaveCount(7);
  await expect(mine.first()).toContainText('Arielle Salt');
  await expect(mine.first()).toHaveAttribute('aria-pressed', 'true');
});

test('a word on a card opens the glossary', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, 'glossary');
  await page.getByRole('searchbox').fill('rattle');
  await expect(page.locator('.glossary dt').first()).toContainText('Rattle');
});

test('pointing at cards in a lesson moves nothing but the cards', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => localStorage.setItem('mm.settings', JSON.stringify({ speed: 'normal', botDelay: 0 })));
  await page.goto('/#/learn/chain-link');
  await expect(page.locator('.side-me .card-btn[data-spot]')).toHaveCount(1); // The outline belongs to the card, so it turns with it.
  await expect(page.locator('.spot')).toHaveCount(0);
  await page.waitForTimeout(1200);
  const look = () => page.evaluate(() => {
    const c = document.querySelector('.coach')!.getBoundingClientRect();
    const under = [...document.querySelectorAll('.side-me .card-btn, .tile:not(.empty)')].filter((x) => { const r = x.getBoundingClientRect(); return Math.min(r.right, c.right) - Math.max(r.left, c.left) > 1 && Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) > 1; });
    return { still: [document.documentElement.scrollHeight, scrollY, c.left, c.top].join(), covered: under.length, picture: document.querySelector('.preview .card')?.getBoundingClientRect().top };
  });
  const before = await look();
  expect(before.covered).toBe(0);
  const tops = new Set<number>();
  const spots = await page.evaluate(() => { const f = document.querySelector<HTMLElement>('.side-me .fan')!; const r = f.getBoundingClientRect(); return [...f.querySelectorAll<HTMLElement>('.fan-slot')].map((x) => [r.left + x.offsetLeft - f.offsetLeft + 18, r.bottom - 60] as const); });
  for (const [x, y] of spots) {
    await page.mouse.move(x, y);
    await page.waitForTimeout(300);
    const now = await look();
    expect(now.still).toBe(before.still);
    expect(now.covered).toBe(0);
    tops.add(now.picture!);
  }
  expect(tops.size, 'the big card stays in one place').toBe(1);
});

test('the lesson box slides to its next place', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => localStorage.setItem('mm.settings', JSON.stringify({ speed: 'normal', botDelay: 0 })));
  await page.goto('/#/learn/read-the-table');
  await page.waitForTimeout(1200);
  const path = await page.evaluate(async () => {
    const at = () => { const r = document.querySelector('.coach')!.getBoundingClientRect(); return [r.left, r.top] as const; };
    for (let k = 0; k < 6; k++) {
      const from = at();
      document.querySelector<HTMLElement>('.coach .big-btn')?.click();
      const seen = new Set<string>();
      for (let i = 0; i < 40; i++) { await new Promise(requestAnimationFrame); seen.add(at().map(Math.round).join()); }
      const to = at();
      if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 60) return seen.size;
    }
    return 0;
  });
  expect(path).toBeGreaterThan(5);
});
