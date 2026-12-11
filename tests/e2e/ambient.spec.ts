import { expect, test, type Page } from '@playwright/test';

/* The clock steps its slow animations (core/ambient.ts); quicker ones run as the browser plays them. */

const CHICAGO = { name: 'Chicago, Illinois, United States', latitude: 41.8781, longitude: -87.6298, timezone: 'America/Chicago' };

async function open(page: Page, now: string, settings: Record<string, unknown> = {}) {
  await page.addInitScript((s) => localStorage.setItem('adhan-clock:settings', JSON.stringify(s)), {
    place: CHICAGO,
    ...settings,
  });
  await page.goto(`/?now=${now}`);
}

/** Looping animations the browser is playing itself, frame by frame. */
const freeLoops = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === 'running')
      .map((a) => (a as CSSAnimation).animationName),
  );

test('slow animations move on in steps and still finish; quick ones play smoothly', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00');
  await expect(page.locator('.cl').first()).toBeVisible();
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent =
      '@keyframes t-spin { to { transform: rotate(360deg); } }' +
      '#t-loop { animation: t-spin 60s linear infinite; } #t-slow { animation: t-spin 11s linear both; }' +
      '#t-quick { animation: t-spin 8s linear; }';
    document.head.append(style);
    for (const id of ['t-loop', 't-slow', 't-quick']) {
      const el = document.createElement('div');
      el.id = id;
      document.body.append(el);
    }
  });
  const anim = (id: string) =>
    page.evaluate((sel) => {
      const a = document.getElementById(sel)!.getAnimations()[0];
      return { state: a?.playState, at: a?.currentTime as number };
    }, id);

  await expect.poll(async () => (await anim('t-loop')).state).toBe('paused');
  expect((await anim('t-slow')).state).toBe('paused');
  expect((await anim('t-quick')).state).toBe('running');
  // Sampled in the page every 50 ms for 1.6 s, the loop holds still between steps and moves on about 500 ms at a time.
  const seen = await page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const a = document.getElementById('t-loop')!.getAnimations()[0];
        const out: number[] = [];
        const t0 = performance.now();
        const id = setInterval(() => {
          out.push(a.currentTime as number);
          if (performance.now() - t0 >= 1600) {
            clearInterval(id);
            done(out);
          }
        }, 50);
      }),
  );
  const moves = seen
    .slice(1)
    .map((t, i) => t - seen[i])
    .filter((d) => d > 0);
  expect(moves.length).toBeGreaterThanOrEqual(2);
  expect(moves.length).toBeLessThanOrEqual(5);
  // Steps are 500 ms apart (a loaded runner's timers land a little early or late); the display's rate would be ~16 ms.
  for (const d of moves) expect(d).toBeGreaterThan(250);
  expect(seen[seen.length - 1]).toBeGreaterThan(seen[0] + 900);

  // The one slow pass ends on time, and whatever waits for it hears that it finished.
  const finished = await page.evaluate(() =>
    Promise.race([
      document
        .getElementById('t-slow')!
        .getAnimations()[0]
        .finished.then((a) => a.playState),
      new Promise((r) => setTimeout(() => r('still waiting'), 13_000)),
    ]),
  );
  expect(finished).toBe('finished');
});

test('the night clock leaves no looping animation to the browser', async ({ page }) => {
  await open(page, '2026-10-29T23:10:00');
  await expect(page.locator('.nt-sky i').first()).toBeAttached();
  await expect.poll(() => freeLoops(page)).toEqual([]);
  const held = await page.evaluate(
    () => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).length,
  );
  expect(held).toBeGreaterThanOrEqual(20);
});

test('the classic medal runs no transition between seconds', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00');
  await expect(page.locator('.cl-medal-arc .arc')).toBeAttached();
  // Over three ticks, nothing on the medal is ever being animated by the browser.
  const busy = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        let n = 0;
        const arc = document.querySelector('.cl-medal-arc .arc')!;
        const id = setInterval(() => (n += arc.getAnimations().length), 100);
        setTimeout(() => {
          clearInterval(id);
          done(n);
        }, 3000);
      }),
  );
  expect(busy).toBe(0);
});
