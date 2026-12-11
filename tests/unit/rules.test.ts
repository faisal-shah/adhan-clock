import { describe, expect, it } from 'vitest';
import { clockState, computeDays } from '../../src/core/schedule';
import type { Settings } from '../../src/core/settings';
import { BUSY_AHEAD_MS, busyNow, PREVIEW_LIMIT_MS, PREVIEW_MARGIN_MS, previewEnd } from '../../src/rules';
import { CHICAGO } from './prayer.test';

// Chicago 2026-10-29: Dhuhr 12:35, iqamah 12:50 (its countdown from 12:49), Asr 16:06.
const at = (hhmmss: string) => {
  const [h, m, s = 0] = hhmmss.split(':').map(Number);
  return new Date(2026, 9, 29, h, m, s);
};
const state = (now: Date, s: Settings = CHICAGO) => clockState(now, computeDays(now, s), s, () => 200);
const NO_UI = { settings: false, viewer: false, previewing: false };

describe('a reload waits for the clock', () => {
  it('while the sequence is on or starts within a few minutes', () => {
    expect(busyNow(null, NO_UI)).toBe(false);
    expect(busyNow(state(at('14:00')), NO_UI)).toBe(false);
    expect(busyNow(state(at('12:35:10')), NO_UI)).toBe(true);
    // Asr's countdown starts at 16:05.
    const soon = new Date(state(at('15:00')).nextTakeover!.getTime() - BUSY_AHEAD_MS + 1000);
    expect(busyNow(state(soon), NO_UI)).toBe(true);
    expect(busyNow(state(new Date(soon.getTime() - 2000)), NO_UI)).toBe(false);
  });

  it('while its settings, the viewer or a preview are open', () => {
    const st = state(at('14:00'));
    expect(busyNow(st, { ...NO_UI, settings: true })).toBe(true);
    expect(busyNow(st, { ...NO_UI, viewer: true })).toBe(true);
    expect(busyNow(st, { ...NO_UI, previewing: true })).toBe(true);
  });
});

describe('a settings preview', () => {
  it('ends on its own after twenty minutes', () => {
    const st = state(at('14:00'));
    expect(previewEnd(st)).toBe(st.now.getTime() + PREVIEW_LIMIT_MS);
  });

  it("ends before the real clock's next takeover", () => {
    const st = state(at('15:50'));
    expect(previewEnd(st)).toBe(st.nextTakeover!.getTime() - PREVIEW_MARGIN_MS);
    expect(st.nextTakeover!.getTime()).toBe(st.next.athan.getTime() - 60_000);
  });

  it('cannot start while the real sequence is on, or a minute before it', () => {
    expect(previewEnd(state(at('12:35:10')))).toBeNull();
    const next = state(at('15:50')).nextTakeover!.getTime();
    expect(previewEnd(state(new Date(next - PREVIEW_MARGIN_MS - 30_000)))).toBeNull();
  });

  it('ends before the tahajjud athan too, when it is on', () => {
    const on: Settings = { ...CHICAGO, tahajjud: { ...CHICAGO.tahajjud, enabled: true } };
    const lastThird = state(at('23:00')).tahajjud.getTime();
    const before = state(new Date(lastThird - 10 * 60_000), on);
    expect(before.nextTakeover!.getTime()).toBe(lastThird);
    expect(previewEnd(before)).toBe(lastThird - PREVIEW_MARGIN_MS);
    expect(state(new Date(lastThird - 10 * 60_000)).nextTakeover!.getTime()).toBeGreaterThan(lastThird);
  });
});
