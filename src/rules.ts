// Pure rules for when the clock may reload or preview, kept apart from the store so they are unit-tested.
import type { ClockState } from './core/schedule';

/** A takeover starting within this long already holds an update reload (the reload and the media's first load take a moment). */
export const BUSY_AHEAD_MS = 3 * 60_000;

/**
 * The clock has something a reload would cut short: the athan
 * sequence, now or within BUSY_AHEAD_MS, its settings, the viewer, a
 * preview.
 */
export function busyNow(
  st: Pick<ClockState, 'now' | 'takeover' | 'nextTakeover'> | null,
  open: { settings: boolean; viewer: boolean; previewing: boolean },
): boolean {
  if (open.settings || open.viewer || open.previewing) return true;
  if (!st) return false;
  return !!st.takeover || (!!st.nextTakeover && st.nextTakeover.getTime() - st.now.getTime() < BUSY_AHEAD_MS);
}

/** A preview left running ends on its own after this long. */
export const PREVIEW_LIMIT_MS = 20 * 60_000;
/** A preview ends this long before the real clock's next takeover, which then starts on the real clock. */
export const PREVIEW_MARGIN_MS = 30_000;
/** Shorter than this before then, a preview is not worth starting. */
const PREVIEW_MIN_MS = 60_000;

/**
 * When a preview started now must end: after PREVIEW_LIMIT_MS, or before
 * the real clock's next takeover (`real`: the clock at the real time), so
 * a preview never hides a real athan. Null when none may start: the real
 * sequence is on, or starts within a minute or so.
 */
export function previewEnd(real: Pick<ClockState, 'now' | 'takeover' | 'nextTakeover'>): number | null {
  if (real.takeover) return null;
  const now = real.now.getTime();
  const end = Math.min(now + PREVIEW_LIMIT_MS, (real.nextTakeover?.getTime() ?? Infinity) - PREVIEW_MARGIN_MS);
  return end - now < PREVIEW_MIN_MS ? null : end;
}
