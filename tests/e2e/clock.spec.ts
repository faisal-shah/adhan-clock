import { expect, test, type Page } from '@playwright/test';

const CHICAGO = { name: 'Chicago, Illinois, United States', latitude: 41.8781, longitude: -87.6298, timezone: 'America/Chicago' };

async function open(page: Page, now: string, settings: Record<string, unknown> = {}) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript((s) => localStorage.setItem('adhan-clock:settings', JSON.stringify(s)), {
    place: CHICAGO,
    ...settings,
  });
  // An empty `now` runs on the page's wall clock (which a test may fake).
  await page.goto(now ? `/?now=${now}` : '/');
  return errors;
}

test('first run asks for a location', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Adhan Clock' })).toBeVisible();
  await expect(page.getByRole('button', { name: "Use this tablet's location" })).toBeVisible();
});

const scenes: [string, string, Record<string, unknown>, string][] = [
  ['calligraphy after Dhuhr', '2026-10-29T12:50:00', {}, '.ct'],
  ['classic afternoon', '2026-10-29T14:53:00', {}, '.cl'],
  ['kids afternoon', '2026-10-29T14:53:00', { dayTheme: 'kids' }, '.kd'],
  ['night', '2026-10-29T23:10:00', {}, '.nt'],
  ['pre-athan countdown', '2026-10-29T12:34:30', {}, '.tk-count'],
  ['athan', '2026-10-29T12:35:10', {}, '.tk-athan'],
  ['dua', '2026-10-29T12:38:30', {}, '.tk-dua'],
  ['iqamah countdown', '2026-10-29T12:49:30', {}, '.tk-count'],
  ["Jumu'ah", '2026-10-30T12:35:10', {}, '.tk-athan'],
];

for (const [name, now, settings, selector] of scenes) {
  test(`renders ${name} without errors`, async ({ page }) => {
    const errors = await open(page, now, settings);
    await expect(page.locator(selector).first()).toBeVisible();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });
}

test('classic theme shows the five prayers with Dhuhr current', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00');
  await expect(page.locator('.cl-prayer')).toHaveCount(5);
  await expect(page.locator('.cl-prayer.current .cl-name')).toHaveText('DHUHR');
  await expect(page.locator('.cl-medal-name')).toHaveText('ASR');
});

const largeScenes: [string, string, Record<string, unknown>, string][] = [
  ['classic', '2026-10-29T14:53:00', {}, '.cl.lgx'],
  ['calligraphy', '2026-10-29T12:50:00', {}, '.ct.lgx'],
  ['kids', '2026-10-29T14:53:00', { dayTheme: 'kids' }, '.kd.lgx'],
  ['gallery', '2026-10-29T14:53:00', { dayTheme: 'gallery' }, '.gl.lgx'],
  ['night', '2026-10-29T23:10:00', {}, '.nt.lgx'],
];

for (const [name, now, settings, selector] of largeScenes) {
  test(`renders large-text ${name} without errors`, async ({ page }) => {
    const errors = await open(page, now, { ...settings, largeText: true });
    await expect(page.locator(selector)).toBeVisible();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });
}

for (const [w, h] of [
  [1280, 800],
  [800, 1280],
])
  for (const [name, now, settings, selector] of largeScenes)
    test(`large text: the gear covers no text, ${name} at ${w}x${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, now, { ...settings, largeText: true });
      await expect(page.locator(selector)).toBeVisible();
      const hits = await page.evaluate((sel) => {
        const gear = document.querySelector('.gear')!.getBoundingClientRect();
        const out: string[] = [];
        const walker = document.createTreeWalker(document.querySelector(sel)!, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const n = walker.currentNode;
          if (!n.textContent!.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const b of range.getClientRects())
            if (b.left < gear.right && b.right > gear.left && b.top < gear.bottom && b.bottom > gear.top)
              out.push(n.textContent!.trim());
        }
        return out;
      }, selector);
      expect(hits).toEqual([]);
    });

test('large text: the timetable lists sunrise and marks the current and next times', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00', { largeText: true });
  await expect(page.locator('.cl-table .lg-row')).toHaveCount(6);
  await expect(page.locator('.cl-table .lg-row').nth(1)).toContainText('SUNRISE');
  await expect(page.locator('.lg-row.cur .lg-name > span')).toHaveText('DHUHR');
  await expect(page.locator('.lg-row.nxt em')).toHaveText('in 1 hr 13 min');
  await expect(page.locator('.lg-medal .cl-medal-name')).toHaveText('ASR');
  await expect(page.getByText(/iqamah/i)).toHaveCount(0);
});

test('large text: during Fajr the next time is sunrise', async ({ page }) => {
  await open(page, '2026-10-29T06:30:00', { largeText: true, calligraphyMinutes: 0 });
  await expect(page.locator('.lg-row.cur .lg-name > span')).toHaveText('FAJR');
  await expect(page.locator('.lg-medal .cl-medal-name')).toHaveText('SUNRISE');
});

test('large text: suhoor and iftar follow the day of each time, not of the evening', async ({ page }) => {
  const evening = { largeText: true, calligraphyMinutes: 0, night: { enabled: false } };
  // 28 Ramadan: tomorrow is a fast.
  await open(page, '2027-03-07T21:00:00', evening);
  await expect(page.locator('.lg-row.nxt em')).toHaveText(['suhoor ends', /^in /]);
  await expect(page.locator('.lg-row', { hasText: 'MAGHRIB' }).locator('em')).toHaveText('iftar');
});

test('large text: no suhoor on the eve of Eid', async ({ page }) => {
  await open(page, '2027-03-08T21:00:00', { largeText: true, calligraphyMinutes: 0, night: { enabled: false } });
  await expect(page.locator('.lg-row.nxt .lg-name > span')).toHaveText('FAJR');
  await expect(page.locator('.lg-row.nxt em')).toHaveText([/^in /]);
});

test('large text: one switch under Display, saved with the settings', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('.row', { hasText: 'Large text' }).getByRole('switch').click();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await expect(page.locator('.cl.lgx')).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('adhan-clock:settings')!));
  expect(stored.largeText).toBe(true);
});

test('settings open, change the theme, and persist', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Kids' }).click();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await expect(page.locator('.kd')).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('adhan-clock:settings')!));
  expect(stored.dayTheme).toBe('kids');
});

test('preview jumps to the athan sequence and exits', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('.panel-nav').getByRole('button', { name: 'Preview' }).click();
  await page.getByRole('button', { name: 'Asr athan' }).click();
  // Previews land 65 s before the athan; the countdown starts at 60 s.
  await expect(page.locator('.tk-count')).toBeVisible({ timeout: 10_000 });
  await page.locator('.preview-bar').getByRole('button', { name: 'Exit' }).click();
  await expect(page.locator('.preview-bar')).toHaveCount(0);
});

test('dismissing the athan returns to the theme', async ({ page }) => {
  await open(page, '2026-10-29T12:35:10');
  await page.getByRole('button', { name: /Stop the athan|Close/ }).click();
  await expect(page.locator('.tk-athan')).toHaveCount(0, { timeout: 3000 });
  await expect(page.locator('.ct')).toBeVisible();
});

test('plays the Dhuhr athan from the right offset and stops on dismiss', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __plays: { at: number; paused: () => boolean }[] };
    w.__plays = [];
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__plays.push({ at: this.currentTime, paused: () => this.paused });
      return orig.call(this);
    };
  });
  await open(page, '2026-10-29T12:35:20');
  await expect.poll(() => page.evaluate(() => (window as any).__plays.length)).toBeGreaterThan(0);
  const at = await page.evaluate(() => (window as any).__plays[0].at);
  expect(at).toBeGreaterThan(18);
  expect(at).toBeLessThan(25);
  await expect.poll(() => page.evaluate(() => (window as any).__plays[0].paused())).toBe(false);
  await page.getByRole('button', { name: 'Stop the athan' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__plays[0].paused())).toBe(true);
});

test('closing the countdown still brings the athan; settings do not stop it; a reload keeps it stopped', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __played: Set<HTMLMediaElement> };
    w.__played = new Set();
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__played.add(this);
      return orig.call(this);
    };
  });
  const errors = await open(page, '2026-10-29T12:34:52');
  // The chime is short; once it ends, anything still sounding is the athan.
  const paused = () => page.evaluate(() => [...(window as any).__played].every((el: HTMLMediaElement) => el.paused));
  await page.locator('.tk-count').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.tk-count')).toHaveCount(0);
  await expect(page.locator('.tk-athan')).toBeVisible({ timeout: 15_000 });
  await expect.poll(paused).toBe(false);

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await page.waitForTimeout(1500);
  expect(await paused()).toBe(false);

  await page.getByRole('button', { name: 'Stop the athan' }).click();
  await expect(page.locator('.tk-athan')).toHaveCount(0);
  // The page starts again at 12:34:52; the countdown and athan it closed stay closed.
  await page.reload();
  await page.waitForTimeout(12_000);
  await expect(page.locator('.tk')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a preview does not silence the real athan later that day', async ({ page }) => {
  // A fake wall clock: Exit returns to wall time, and the real Asr (16:06) follows the preview.
  await page.clock.install({ time: new Date('2026-10-29T16:03:00-05:00') });
  await page.addInitScript(() => {
    const w = window as unknown as { __played: Set<HTMLMediaElement> };
    w.__played = new Set();
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__played.add(this);
      return orig.call(this);
    };
  });
  await page.addInitScript((s) => localStorage.setItem('adhan-clock:settings', JSON.stringify(s)), { place: CHICAGO });
  await page.goto('/');
  const sounding = () => page.evaluate(() => [...(window as any).__played].some((el: HTMLMediaElement) => !el.paused));

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('.panel-nav').getByRole('button', { name: 'Preview' }).click();
  await page.getByRole('button', { name: 'Asr athan' }).click();
  await page.clock.runFor(70_000);
  await expect(page.locator('.tk-athan')).toBeVisible();
  await expect.poll(sounding).toBe(true);
  await page.locator('.preview-bar').getByRole('button', { name: 'Exit' }).click();
  await page.clock.runFor(2_000);
  await expect.poll(sounding).toBe(false);

  await page.clock.runFor(125_000); // to 16:06:15 on the wall clock
  await expect(page.locator('.tk-athan')).toBeVisible();
  await expect.poll(sounding).toBe(true);
});

/** Record every media element played, from before the page loads; `sounding` says whether one is playing. */
async function recordPlays(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __played: Set<HTMLMediaElement> };
    w.__played = new Set();
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__played.add(this);
      return orig.call(this);
    };
  });
}
const sounding = (page: Page) => page.evaluate(() => [...(window as any).__played].some((el: HTMLMediaElement) => !el.paused));

test('a preview left running ends before the real athan sequence, which then sounds', async ({ page }) => {
  // Asr's countdown starts at 16:05: a preview started at 16:03 ends by 16:04:30.
  await page.clock.install({ time: new Date('2026-10-29T16:03:00-05:00') });
  await recordPlays(page);
  const errors = await open(page, '');
  await openSettings(page, 'Preview');
  await page.getByRole('button', { name: 'Dhuhr athan' }).click();
  await expect(page.locator('.preview-bar')).toBeVisible();
  await page.clock.runFor(95_000);
  await expect(page.locator('.preview-bar')).toHaveCount(0);
  await page.clock.runFor(120_000); // to 16:06:35
  await expect(page.locator('.tk-athan')).toBeVisible();
  await expect.poll(() => sounding(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('previews wait while the real athan sequence is on, and leave its athan sounding', async ({ page }) => {
  await recordPlays(page);
  const errors = await open(page, '2026-10-29T12:35:10');
  await expect.poll(() => sounding(page)).toBe(true);
  await openSettings(page, 'Preview');
  await expect(page.locator('.panel-warn')).toContainText('Previews wait until the athan sequence ends.');
  await expect(page.getByRole('button', { name: 'Asr athan' })).toBeDisabled();
  expect(await sounding(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('an athan whose recording could not be fetched is tried again while its phase lasts', async ({ page }) => {
  await recordPlays(page);
  // The network fails for the first 3 s: the warm-up fetch and the athan's own first try both fail.
  let refused = 0;
  const until = Date.now() + 3000;
  await page.route('**/audio/athan-*.mp3', (r) => (Date.now() < until ? (refused++, r.abort()) : r.fallback()));
  const errors = await open(page, '2026-10-29T12:35:10');
  await expect(page.locator('.tk-athan')).toBeVisible();
  await expect.poll(() => sounding(page), { timeout: 15_000 }).toBe(true);
  expect(refused).toBeGreaterThanOrEqual(1);
  expect(errors.filter((e) => !e.includes('ERR_FAILED'))).toEqual([]);
});

test('Fajr uses the Fajr athan', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => r.url().includes('/audio/') && urls.push(r.url()));
  await open(page, '2026-10-29T06:02:10');
  await expect.poll(() => urls.some((u) => u.endsWith('athan-fajr-1.mp3'))).toBe(true);
});

test('gallery rotates captioned photos by the configured interval', async ({ page }) => {
  const items = ['a', 'b', 'c'].map((id) => ({
    id,
    file: 'kul-sharif.webp',
    fileSm: 'kul-sharif-sm.webp',
    category: 'mosques',
    title: `Title ${id}`,
    subtitle: 'Somewhere',
    fit: 'cover',
    focus: '50% 50%',
    tones: { gallery: 'light', calligraphy: 'dark' },
    credit: {},
  }));
  await page.route('**/gallery/index.json', (r) => r.fulfill({ json: items }));
  const errors = await open(page, '2026-10-29T14:53:00', {
    dayTheme: 'gallery',
    gallery: { minutes: 5, categories: { mosques: true, learning: true, treasures: true, landscapes: true, calligraphy: false } },
  });
  await expect(page.locator('.gl-title')).toHaveText(/Title [abc]/);
  await expect(page.locator('.gl-cat')).toHaveText('Mosques of the World');
  await expect(page.locator('.gl-p')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('works offline after the first visit: reload, photos and the athan', async ({ page, context }) => {
  test.setTimeout(60_000);
  await open(page, '2026-10-29T12:34:50');
  // The first visit installs the service worker and precaches everything;
  // it controls the page from the next load.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  const failed: string[] = [];
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (!u.includes('open-meteo') && !u.includes('bigdatacloud')) failed.push(u);
  });
  await page.goto('/?now=2026-10-29T12:35:05');
  await expect(page.locator('.tk-athan')).toBeVisible();
  await expect(page.locator('.tk-bg img')).toHaveJSProperty('complete', true);
  const played = await page.evaluate(async () => {
    const r = await fetch('/audio/athan-1.mp3');
    return r.ok && (await r.blob()).size > 100_000;
  });
  expect(played).toBe(true);
  expect(failed).toEqual([]);
});

test('gallery shows calligraphy pieces with their meaning', async ({ page }) => {
  await page.route('**/gallery/index.json', (r) => r.fulfill({ json: [] }));
  const errors = await open(page, '2026-10-29T14:53:00', { dayTheme: 'gallery' });
  await expect(page.locator('.gl-cat')).toHaveText('Calligraphy');
  await expect(page.locator('.gl-art .callig-art')).toBeVisible();
  await expect(page.locator('.gl-sub')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test('showcase: browse calligraphy full screen with keys', async ({ page }) => {
  const errors = await open(page, '2026-10-29T14:53:00');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('.panel-nav').getByRole('button', { name: 'Preview' }).click();
  await page
    .locator('.pv-tabs')
    .getByRole('button', { name: /Calligraphy/ })
    .click();
  await page.locator('.pv-tile').first().click();
  await expect(page.locator('.viewer .gl-art .callig-art')).toBeVisible();
  await expect(page.locator('.viewer-count')).toHaveText(/^1 \/ \d+$/);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.viewer-count')).toHaveText(/^2 \/ \d+$/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.viewer')).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function openSettings(page: Page, section: string) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('.panel-nav').getByRole('button', { name: section }).click();
}

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('adhan-clock:settings')!));

test('backgrounds: choose any gallery photo for a prayer', async ({ page }) => {
  const errors = await open(page, '2026-10-29T06:30:00', { dayTheme: 'calligraphy' });
  await openSettings(page, 'Backgrounds');
  // A background opens at its own part of the day: Isha's at 7:16 PM, ten minutes after the athan.
  await page.locator('.bg-slot').nth(5).locator('.bg-thumb').first().click();
  await expect(page.locator('.viewer .ct-headline .big')).toHaveText('ISHA');
  await expect(page.locator('.viewer .ct-clock')).toHaveText(/^7:16/);
  await page.keyboard.press('Escape');
  const fajr = page.locator('.bg-slot').first();
  await expect(fajr.locator('.bg-slot-count')).toHaveText('2 photos · suggested');
  await fajr.getByRole('button', { name: 'Choose photos' }).click();

  const picker = page.getByRole('dialog', { name: 'Fajr backgrounds' });
  await picker.getByRole('button', { name: 'Sheikh Lotfollah Mosque', exact: true }).click();
  await picker.getByRole('button', { name: 'Ortaköy Mosque', exact: true }).click();
  await picker.getByRole('button', { name: 'Lakeside Mosque', exact: true }).click();
  expect((await stored(page)).backgrounds.fajr).toEqual(['sheikh-lotfollah']);

  // Preview it full screen as the calligraphy theme lays it out.
  await picker.getByRole('button', { name: 'Preview Sheikh Lotfollah Mosque' }).click();
  await expect(page.locator('.viewer .ct .ph-cover')).toHaveAttribute('src', '/gallery/sheikh-lotfollah.webp');
  await expect(page.locator('.viewer-use')).toHaveText('In the Fajr set · remove');
  await page.keyboard.press('Escape');
  await picker.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Close settings' }).click();
  // The new photo crossfades in over the old one.
  await expect(page.locator('.ct .ct-photo .ph-cover').last()).toHaveAttribute('src', '/gallery/sheikh-lotfollah.webp');

  await openSettings(page, 'Backgrounds');
  await page.locator('.bg-slot').first().getByRole('button', { name: 'Choose photos' }).click();
  await picker.getByRole('button', { name: 'Use the suggested' }).click();
  expect((await stored(page)).backgrounds.fajr).toBeNull();
  expect(errors).toEqual([]);
});

test('gallery: upload a photo, make it a background, delete it', async ({ page }) => {
  const errors = await open(page, '2026-10-29T14:53:00');
  await openSettings(page, 'Preview');
  await page
    .locator('.pv-tabs')
    .getByRole('button', { name: /Gallery/ })
    .click();
  await page.locator('.up-tile input').setInputFiles('public/gallery/kul-sharif.webp');
  const tile = page.locator('.pv-group', { has: page.locator('.up-tile') }).locator('.pv-cell');
  await expect(tile).toBeVisible();

  await tile.locator('.pv-tile').click();
  await expect(page.locator('.viewer .gl-title')).toHaveText('kul sharif');
  await expect(page.locator('.viewer .gl-cat')).toHaveText('Your Photos');
  await page.locator('.viewer-slots').getByRole('button', { name: 'Isha' }).click();
  await expect(page.locator('.viewer-slots').getByRole('button', { name: 'Isha' })).toHaveAttribute('aria-pressed', 'true');
  const isha = (await stored(page)).backgrounds.isha as string[];
  expect(isha).toHaveLength(3);
  expect(isha.filter((id) => id.startsWith('upload:'))).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(tile.locator('.pv-note')).toHaveText('Isha');

  page.once('dialog', (d) => d.accept());
  await tile.getByRole('button', { name: 'Delete kul sharif' }).click();
  await expect(tile).toHaveCount(0);
  expect(((await stored(page)).backgrounds.isha as string[]).sort()).toEqual(['shah-alam', 'suleymaniye']);
  expect(errors).toEqual([]);
});

test('backgrounds: select every photo, or a whole group', async ({ page }) => {
  const errors = await open(page, '2026-10-29T06:30:00', { dayTheme: 'calligraphy' });
  await openSettings(page, 'Backgrounds');
  await page.locator('.bg-slot').first().getByRole('button', { name: 'Choose photos' }).click();
  const picker = page.getByRole('dialog', { name: 'Fajr backgrounds' });
  const selectAll = picker.getByRole('button', { name: 'Select all', exact: true });

  const total = await picker.locator('.pk-tile').count();
  await selectAll.click();
  expect((await stored(page)).backgrounds.fajr).toBe('all');
  await expect(picker.locator('.pk-tile.on')).toHaveCount(total);
  await expect(selectAll).toHaveCount(0);
  await expect(picker.locator('.picker-head p')).toHaveText(
    `All ${total} photos, a different one each day, and any you add later`,
  );

  // A photo added later joins the rotation.
  await picker.locator('.up-tile input').setInputFiles('public/gallery/kul-sharif.webp');
  await expect(picker.locator('.pk-tile.on')).toHaveCount(total + 1);
  expect((await stored(page)).backgrounds.fajr).toBe('all');

  // Deselect one group, then select it again.
  const treasures = picker.locator('.pk-group', { hasText: 'Treasures of Islamic Civilization' });
  const inTreasures = await treasures.locator('.pk-tile').count();
  await picker.getByRole('button', { name: 'Deselect all: Treasures of Islamic Civilization' }).click();
  await expect(treasures.locator('.pk-tile.on')).toHaveCount(0);
  expect((await stored(page)).backgrounds.fajr).toHaveLength(total + 1 - inTreasures);
  await expect(selectAll).toBeVisible();
  await picker.getByRole('button', { name: 'Select all: Treasures of Islamic Civilization' }).click();
  expect((await stored(page)).backgrounds.fajr).toBe('all');

  // Deselect everything, then choose just one: until then the suggested photos show.
  await picker.getByRole('button', { name: 'Deselect all', exact: true }).click();
  expect((await stored(page)).backgrounds.fajr).toEqual([]);
  await expect(picker.locator('.pk-tile.on')).toHaveCount(0);
  await expect(picker.locator('.picker-head p')).toHaveText('None chosen, so the suggested photos show');
  await expect(picker.getByRole('button', { name: 'Deselect all', exact: true })).toHaveCount(0);
  await picker.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.bg-slot').first().locator('.bg-slot-count')).toHaveText('2 photos · suggested');
  await page.locator('.bg-slot').first().getByRole('button', { name: 'Choose photos' }).click();
  await picker.getByRole('button', { name: 'Taksim Mosque', exact: true }).click();
  expect((await stored(page)).backgrounds.fajr).toEqual(['taksim']);
  await picker.getByRole('button', { name: 'Select all', exact: true }).click();

  await picker.getByRole('button', { name: 'Done' }).click();
  const fajr = page.locator('.bg-slot').first();
  await expect(fajr.locator('.bg-slot-count')).toHaveText(`All ${total + 1} photos`);
  await expect(fajr.locator('.bg-thumb')).toHaveCount(total + 1);
  await expect(fajr.locator('.bg-thumb').first().locator('.bg-today')).toHaveText('Today');
  expect(errors).toEqual([]);
});

test('display: a new daytime theme shows at once, even in the calligraphy window', async ({ page }) => {
  // 25 minutes after the Dhuhr athan (12:35), inside its 45-minute calligraphy window. A fake
  // wall clock rather than ?now=, because exiting the preview returns to wall time.
  await page.clock.install({ time: new Date('2026-10-29T13:00:00-05:00') });
  const errors = await open(page, '');
  await expect(page.locator('.stage')).toHaveClass(/theme-calligraphy/);
  await openSettings(page, 'Display');
  const row = page.locator('.row', { hasText: 'Daytime theme' });
  await expect(row.locator('.row-hint')).toContainText('Calligraphy is on after the Dhuhr athan until 1:20');
  await row.getByRole('button', { name: 'Kids' }).click();
  await expect(row.locator('.row-hint')).toHaveText('Shown outside the calligraphy window and the night hours.');
  await page.getByRole('button', { name: 'Close settings' }).click();
  await expect(page.locator('.stage')).toHaveClass(/theme-kids/);

  // A preview runs and ends without bringing the window back.
  await openSettings(page, 'Preview');
  await page.getByRole('button', { name: /Ramadan · before iftar/ }).click();
  await expect(page.locator('.preview-bar')).toBeVisible();
  await page.locator('.preview-bar').getByRole('button', { name: 'Exit' }).click();
  await expect(page.locator('.preview-bar')).toHaveCount(0);
  await expect(page.locator('.stage')).toHaveClass(/theme-kids/);
  expect(errors).toEqual([]);
});

test('moments: Ramadan before iftar lands on a real Ramadan date', async ({ page }) => {
  await open(page, '2026-10-29T14:53:00');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('.panel-nav').getByRole('button', { name: 'Preview' }).click();
  await page.getByRole('button', { name: /Ramadan · before iftar/ }).click();
  await expect(page.locator('.cl-medal-name')).toHaveText('IFTAR');
  await expect(page.locator('.cl-date')).toContainText('RAMADAN');
  await expect(page.locator('.greeting-en')).toHaveText('Ramadan Kareem');
});
