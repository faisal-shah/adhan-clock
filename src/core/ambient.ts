/**
 * Slow motion. Every CSS animation or transition that loops forever or
 * takes `AMBIENT_SLOW_MS` or more for its one pass (the themes' stars,
 * sheen, photo pan, rays and kids' scenery, the athan's motes, rays and
 * zoom, the night clock's drift) is held paused and moved on by hand every
 * `AMBIENT_STEP_MS`, to where it would be by then. On a wall tablet any
 * change on screen costs a full-screen composite, whatever its size: a
 * twinkle running at the display's rate kept one to two cores busy all day;
 * stepped, it costs a few frames a second, and motion that slow looks the
 * same. Quicker animations (a fade, the takeover's countdown ring) run as
 * the browser plays them.
 *
 * An animation is found on the first step after it starts, so it runs as the
 * browser plays it for at most one step. A one-pass animation stepped to its
 * end is finished (its `finished` promise resolves, its fill holds). One
 * paused by its own CSS (`animation-play-state: paused`) is left alone.
 */
export const AMBIENT_STEP_MS = 500;
export const AMBIENT_SLOW_MS = 10_000;

function slow(a: Animation): boolean {
  const t = a.effect?.getComputedTiming();
  return !!t && (t.endTime === Infinity || Number(t.activeDuration) >= AMBIENT_SLOW_MS);
}

/** Hold each new slow animation, and move the held ones on by `elapsed` ms. */
function step(held: WeakSet<Animation>, elapsed: number): void {
  for (const a of document.getAnimations()) {
    if (!held.has(a)) {
      if (a.playState !== 'running' || !slow(a)) continue;
      a.pause();
      held.add(a);
    } else if (a.playState === 'paused') {
      const next = ((a.currentTime as number | null) ?? 0) + elapsed;
      if (next >= Number(a.effect!.getComputedTiming().endTime)) a.finish();
      else a.currentTime = next;
    }
  }
}

export function stepAmbientMotion(): void {
  const held = new WeakSet<Animation>();
  let last = performance.now();
  setInterval(() => {
    const t = performance.now();
    step(held, t - last);
    last = t;
  }, AMBIENT_STEP_MS);
}
