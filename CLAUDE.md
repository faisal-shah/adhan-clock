# Adhan Clock — maintainer notes

Static Vite + Preact + TypeScript app; see README.md for what it does.
Firebase project `adhan-clock-fs` belongs to faisal.shah@gmail.com (pass
`--account faisal.shah@gmail.com` to firebase/gcloud; another account is the
CLI default). Deploys go through GitHub Actions (WIF provider
`projects/727253655931/locations/global/workloadIdentityPools/github/providers/github`,
service account `github-deployer@adhan-clock-fs.iam.gserviceaccount.com`).
The GitHub repo is `faisal-shah/adhan-clock` (public); the default `gh`
account on this machine is a different user, so use
`GH_TOKEN=$(gh auth token --user faisal-shah)`.

## Architecture

```mermaid
flowchart LR
  settings[(localStorage settings)] --> store
  uploads[(IndexedDB uploads)] --> store
  idx[/public/*/index.json/] --> store
  clockts[core/clock.ts virtual time] --> store
  store["store.ts signals"] -->|computeDays + clockState| state[ClockState]
  state --> App
  state --> audio[audio.ts controller]
  App --> Themes[Calligraphy / Classic / Kids / Night]
  App --> Takeover[Takeover.tsx phases]
  audio --> kiosk[core/kiosk.ts Fully brightness, wake]
```

- `src/core/schedule.ts` is the heart: a pure function from (now, three days
  of prayer times, settings, athan lengths, dismissed ids) to `ClockState` —
  the days are the place's yesterday, today and tomorrow (`placeDay`), so a
  tablet set to another zone still has a current and next prayer —
  current/next prayer, countdown, period, takeover phase, theme. Everything
  time-based is derived here and unit-tested in `tests/unit/schedule.test.ts`
  (run with `TZ=America/Chicago`; `npm test` sets it).
- Takeover phases are time windows, not timers: `pre` [athan−60 s, athan),
  `athan` [athan, athan+recording length), `dua` 75 s, `iqamah`
  [iqamah−60 s, iqamah). A reload mid-athan rejoins the recording at the right
  offset (`audio.ts`).
- Dismissed ids end things early: one takeover phase (`phaseId(t)`,
  `<slot id>:<phase>`; the phases after it still come) or a prayer's
  calligraphy window (`calligraphyWindowId(slot)`, added by `setDayTheme` so a
  newly chosen daytime theme shows at once). They are kept in localStorage,
  pruned to yesterday on, so a reload or update can't bring back an athan the
  user stopped. `ClockState.themeUntil` is when the calligraphy window or
  night hours hand back to the daytime theme.
- `core/clock.ts` reads `?now=` / `?speed=`. Settings previews go through
  `startPreview()` / `endPreview()` in the store, which move the clock, the
  tick, the preview theme and the dismissals in one batch (an effect that saw
  preview time as wall time would mark the real athan as played). A preview
  has its own dismissals (not saved) and its own `previewRun()` number, which
  keys what the audio controller has played. A preview never holds off the
  real athan sequence: none starts during it or within a minute and a half
  of it (the settings panel says why, `previewRefusal`), and one left
  running ends after 20 minutes or 30 s before the real clock's next
  takeover (`ClockState.nextTakeover`), whichever is first (`previewEnd`
  in `src/rules.ts`). The end is kept as wall-clock time left, since the
  clock's own time may come from `?now=`.
- New deploys reload only when nothing would be interrupted: no takeover now
  or within 3 minutes, settings, viewer or preview (`busyNow` in
  `src/rules.ts`, used by `main.tsx`).
- Each phase's sound starts once (`handled` in `audio.ts`, keyed by preview
  run, slot and phase, pruned to yesterday on). A recording that could not
  be fetched is tried again 5 s later while its phase lasts; a play the
  browser blocked is replayed by the next tap only while its phase lasts.
  Recordings no longer chosen are let go (their blob URLs revoked).
- `recordingFor` gives an athan's recording, falling back to the default
  athan when an uploaded one can't be read once `mediaLoaded`; `loadMedia`
  retries failed loads a minute later. Upload writes resolve when the
  IndexedDB transaction commits.
- Settings are parsed at the localStorage boundary by `sanitizeSettings`
  (type-checked overlay onto defaults, enum validation, numbers clamped to
  `RANGES`, place validation). The settings steppers take their bounds from
  `limits()`, so the two agree. Inside the app, settings are trusted.

## Layout system

Each theme is drawn on a 1600×1000 design canvas: `html { font-size:
min(0.625vw, 1vh) }`, so `1rem` = 10 design px. Use rem for everything inside
themes; anchor to viewport edges so other aspect ratios still look right.
Large single-line text (clocks) needs `line-height` on the *container* too,
or the parent's strut (Poppins, normal line-height) inflates the box.

Large text (`settings.largeText`) swaps each theme for its layout in
`themes/LargeThemes.tsx` (`Theme`, `CalligraphyView` and `GalleryView` in
`Theme.tsx` choose; the Viewer goes through them too), styled by
`styles/large.css` under `.lgx`. The six times and which is current or next
come from `dayMarks()` in `schedule.ts`: sunrise is a mark, so it is next
during Fajr and current until Dhuhr. Portrait screens with large text get a
1000x1600 canvas (`html[data-text='large']`, set in `main.tsx`); the normal
themes have no portrait layout. Taller-than-canvas screens spread the Kids
clouds and cards with `--extra`.

## Sync with Manwar

Manwar (`faisal-shah/manwar`) runs this clock as its wall's prayer face
(`src/prayer/`, ported from this repo). Fixes and features go both ways;
Manwar's copies differ in household settings (place, time format and
weather unit) and in scoping: every style rule under `.prayer-face`, `pf-`
prefixed keyframes and shared class names (`.small` is `.pf-small`).
`styles/large.css` and `themes/LargeThemes.tsx` are the same in both but
for those differences and two Manwar style rules (see Manwar's CLAUDE.md,
Large text).

## Motion

On a wall tablet (Mali-T830 class GPU) any change on screen costs a
full-screen composite, so motion at the display's rate costs one to two
cores however small it is. `core/ambient.ts` holds every animation or
transition that loops forever or takes 10 s or more for one pass and moves
it on every 500 ms; one stepped to its end is finished. Quicker ones play as
the browser plays them, so nothing quick may run without end or restart
itself every second: the classic medal's arc has no transition, as it moves
once a second with the countdown (`tests/e2e/ambient.spec.ts`). Measure on
the tablet: `top` over adb for Cromite's processes, and
`document.getAnimations()` over its DevTools socket.

## Visual verification

Run the dev server in tmux (`tmux new -d -s adhan-dev 'npx vite --port 5173
--host 127.0.0.1'`) and render scenarios with `tests/visual/shoot.mjs` at
1280×800 (`W`, `H`, `DPR`, `WAIT` env vars). Look at the PNGs; the Playwright
suite only proves things render without errors.

## Content sets

- `public/calligraphy/index.json`: artwork by id. Period ids (`fajr`, `dhuhr`,
  ...) replace the font in `Calligraphy`; phrase ids (`bismillah`, `eid`,
  `ramadan`, `jumuah-mubarak`, `fajr-call`) are looked up with `findArt` /
  `Phrase`; `kind: "gallery"` pieces join the Gallery rotation. Everything
  degrades to the Ruqaa font when a piece is missing.
- `public/gallery/index.json`: the photo library. Photos have `fit`
  (`cover` scenes, `contain` museum objects shown over a blurred copy),
  captions from the source records, `tones` (overlay text tone per layout)
  and optional `slots` (the suggested backgrounds for those parts of the
  day). The Gallery order is a per-day seeded shuffle.
```mermaid
flowchart LR
  manifest[scripts/gallery/manifest.json] --> script[scripts/gallery/process.py]
  layout[src/core/photo-layout.json] --> script
  layout --> processImage[processImage uploads]
  layout --> PhotoView
  script --> index[public/gallery/index.json]
  processImage --> idb[(IndexedDB uploads)]
  index --> photos[store.photos]
  idb --> photos
  photos --> gallery[Gallery theme]
  photos --> rot[backgroundsFor slot]
  bgs[(settings.backgrounds)] --> rot
  rot --> ct[Calligraphy theme and takeovers]
```

- `src/core/photo-layout.json` describes the two photo layouts (Gallery,
  calligraphy): the text regions tones are measured on and the box a
  `contain` object sits in. `scripts/gallery/process.py`, upload processing
  (`processImage`) and `PhotoView` all read it; change it, then rebuild the
  library.
- `store.photos` merges bundled photos and image uploads (`upload:<id>`).
  `settings.backgrounds[slot]` is a `PhotoChoice`: a list of photo ids
  (possibly empty), `'all'` (the whole library, including later uploads), or
  null for the library's suggestions. `chosenBackgrounds` is what the picker
  and viewer show as chosen; `backgroundsFor` is the rotation, which drops
  ids that no longer exist and falls back to the suggestions when none are
  left. Writes go through `chooseBackgrounds`, which stores a list that
  covers the library as `'all'`.
- A rotation is ordered by a hash of each photo id (stable as photos come
  and go, categories mixed), not by the stored list. `photoForDay` offsets
  each slot by `n / 7` photos, so slots sharing a pool show different photos
  on the same day; `upcoming` gives the rotation from today on.
- The viewer shows a background as the calligraphy theme would a little way
  into its slot's part of today (`clockInSlot`, `periodMoment`); the
  *Through the day* previews land on the same moments.

## Gotchas

- Uthmani Quran text (from Tanzil) needs Amiri Quran: wrap with
  `isUthmani()` → `.quranic` (it also needs a taller line-height).
- Daily items are filtered by English length for tight layouts
  (`dailyItem(now, minutes, type, maxEnglish)`).
- Taglines come from Saheeh International and contain translator brackets;
  `splitTagline` strips them for pills.
- Chrome blocks autoplay until a user gesture; `audioBlocked` shows a tap
  badge. Fully Kiosk with "Autoplay Audio" avoids it.
- `Crossfade` keeps the outgoing layer for `ms`; use `fadeOut` when the new
  content is empty (takeover ending).
- Bundled asset indexes (`public/*/index.json`) are produced by the scripts in
  `scripts/*/`; regenerate rather than hand-edit.
- Leaving a preview returns to wall time, not to `?now=`: e2e tests that
  exit a preview fake the wall clock with `page.clock.install` instead.
- Type-check with `npx tsc --noEmit` (as `npm run build` does). `tsc -b`
  writes `.js` files beside the sources, and Vite resolves `.js` before
  `.ts`, so the dev server then serves the stale copies; `git clean` them.
- Run prettier on `src` and `tests` only: the manifests under `scripts/` are
  written by the scripts themselves (`--pin`) in Python's JSON layout.
