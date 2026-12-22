import { expect, test } from '@playwright/test';

/** Each moment's animation, its length and its easing. These came from the last playtest build and must not drift. */
const TIMES: [string, string, string, string, string][] = [
  // parent classes, element classes, animation, duration, easing
  ['', 'xc-card enter', 'slam', '0.34s', 'cubic-bezier(0.2, 1.4, 0.4, 1)'],
  ['', 'xc-card enter from-wall', 'unwall', '0.48s', 'cubic-bezier(0.2, 0.9, 0.3, 1)'],
  ['', 'callout green', 'callout', '1.5s', 'cubic-bezier(0.2, 1.2, 0.3, 1)'],
  ['', 'turn-banner me', 'banner', '1.5s', 'cubic-bezier(0.2, 0.7, 0.2, 1)'],
  ['', 'floater', 'float-up', '1.3s', 'ease-out'],
  ['', 'portrait-face hurt', 'hurt', '0.4s', 'ease-in-out'],
  ['', 'portrait-hp', 'hp-pop', '0.35s', 'ease-out'],
  ['', 'tile', 'tile-in', '0.28s', 'ease-out'],
  ['', 'tile minion', 'rise', '0.62s', 'cubic-bezier(0.2, 0.9, 0.3, 1)'],
  ['fan-slot', 'card-btn', 'draw-in', '0.3s', 'ease-out'],
  ['fan fan-top|fan-slot', 'cw', 'draw-in-top', '0.3s', 'ease-out'],
  ['', 'turn-chip', 'chip-in', '0.4s', 'ease-out'],
  ['', 'respond-tag', 'chip-in', '0.3s', 'ease-out'],
  ['', 'st-entry fresh', 'slide-in', '0.45s', 'cubic-bezier(0.2, 0.9, 0.3, 1)'],
  ['', 'pop', 'hp-pop', '0.35s', 'ease-out'],
  ['', 'reflow', 'reflow', '0.2s', 'cubic-bezier(0.2, 0.9, 0.3, 1)'],
  ['', 'fly', 'fly', '0.26s', 'cubic-bezier(0.2, 0.9, 0.3, 1)'],
  ['', 'toast', 'toast', '2.6s', 'ease'],
  ['', 'shake', 'shake', '0.35s', 'ease-in-out'],
  ['', 'thinking', 'think', '1.2s', 'ease-in-out'],
];

test('every carried-over animation keeps its timing', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  for (const [parents, cls, name, duration, easing] of TIMES) {
    const got = await page.evaluate(([ps, c]) => {
      let at: HTMLElement = document.body;
      const roots: HTMLElement[] = [];
      for (const p of ps!.split('|').filter(Boolean)) {
        const el = document.createElement('div');
        el.className = p;
        at.append(el);
        roots.push(el);
        at = el;
      }
      const el = document.createElement('div');
      el.className = c!;
      at.append(el);
      const s = getComputedStyle(el);
      const out = [s.animationName, s.animationDuration, s.animationTimingFunction];
      (roots[0] ?? el).remove();
      return out;
    }, [parents, cls]);
    expect(got, cls).toEqual([name, duration, easing]);
  }
});

test('nothing animates layout, colour or shadow', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  const used = await page.evaluate(() => {
    const out = new Set<string>();
    for (const sheet of document.styleSheets) {
      for (const r of sheet.cssRules) {
        if (r instanceof CSSKeyframesRule) for (const k of r.cssRules) for (const p of (k as CSSKeyframeRule).style) out.add(p);
        // Transitions here use a variable for their time, so read the property names from the text.
        const t = r instanceof CSSStyleRule ? /transition: ([^;]+);/.exec(r.cssText)?.[1] : undefined;
        if (t && !t.startsWith('none')) t.split(/,(?![^(]*\))/).forEach((x) => out.add(x.trim().split(' ')[0]!));
      }
    }
    return [...out].sort();
  });
  expect(used).toEqual(['filter', 'opacity', 'scale', 'transform', 'translate']);
});

test('an attack nobody can answer still lands on the table before it resolves', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => localStorage.setItem('mm.settings', JSON.stringify({ speed: 'normal' })));
  await page.goto('/#/learn/first-hit');
  await page.locator("[data-nav='hand'][data-card='gale-strike']").click();
  await page.locator('.action-bar .big-btn').click();
  await page.waitForTimeout(350);
  await expect(page.locator('.xc-card.enter')).toBeVisible();
  // Nothing to decide, so nothing is asked.
  await expect(page.locator('.action-bar .big-btn')).toHaveCount(0);
  await expect(page.locator('.sheet h2')).toHaveText('Got it');
});

test('words that pop up stay long enough to read, and the bots wait for them', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  test.setTimeout(60_000);
  await page.addInitScript(() => localStorage.setItem('mm.settings', JSON.stringify({ speed: 'normal' })));
  await page.goto('/#/play/watch');
  await page.getByRole('button', { name: 'Watch the duel' }).click();
  const shown = await page.evaluate(async () => {
    const out: { text: string; ms: number; turns: number }[] = [];
    const turn = () => Number(/\d+/.exec(document.querySelector('.turn-chip')!.textContent!)![0]);
    let now: { text: string; from: number; turn: number } | null = null;
    const end = performance.now() + 22_000;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      const text = document.querySelector<HTMLElement>('.callout, .turn-banner')?.innerText ?? null;
      if (now && text !== now.text) { out.push({ text: now.text, ms: performance.now() - now.from, turns: turn() - now.turn }); now = null; }
      if (text && !now) now = { text, from: performance.now(), turn: turn() };
    }
    return out;
  });
  expect(shown.length).toBeGreaterThan(0);
  for (const { text, ms, turns } of shown) {
    expect(ms, text).toBeGreaterThan(Math.min(5000, Math.max(1500, 900 + text.length * 55)) - 150);
    expect(turns, text).toBe(0);
  }
});
