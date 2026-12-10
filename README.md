# Adhan Clock

A prayer-time clock for a wall-mounted tablet, in the spirit of the Masjidal
Athan Clock: full-screen themes, Arabic calligraphy for each prayer, the athan
with a dua afterwards, and a quiet night mode for the bedroom.

Live: **https://adhan-clock-fs.web.app**

It is a static web app. Prayer times are calculated on the tablet from its
location ([adhan-js](https://github.com/batoulapps/adhan-js)); settings,
uploaded photos and uploaded recordings stay in that tablet's browser. There is
no account and no server.

## What it shows

| Screen | When |
|---|---|
| **Calligraphy** | From each athan for a set time (45 min by default): a photo for the time of day, the prayer's name in gold calligraphy, "It's Dhuhr time", the current and next prayer in a dial, sunrise/sunset, weather. |
| **Classic**, **Kids** or **Gallery** | The rest of the day (your choice in Settings → Display; choosing one during the calligraphy time switches to it straight away). Classic: clock card, five prayer cards, countdown medallion, verse/hadith/dua of the day. Kids: cartoon sky, cards, reminders on the grass. Gallery: a calendar-style rotation of captioned photographs (mosques of the world, treasures of Islamic civilization, manuscripts, lands of Islam, your own photos) and calligraphy pieces, with the prayer times along the foot. |
| **Night** | From an hour after Isha until Fajr: a dim, drifting clock with the Fajr and last-third-of-night times. |
| **Athan sequence** | One-minute countdown, then the athan with "It's Dhuhr time", then the dua after the athan, then the final minute before iqamah. |

```mermaid
flowchart LR
    T1[Theme] -->|athan − 60 s| C[Countdown]
    C -->|athan| A["It's Dhuhr time<br/>athan plays"]
    A -->|recording ends| D[Dua after<br/>the athan]
    D -->|75 s| T2[Theme]
    T2 -->|iqamah − 60 s| I[Iqamah<br/>countdown]
    I -->|iqamah| T3[Theme]
    A -.->|Stop the athan| Q[Theme, quiet]
    Q -->|recording would have ended| D
```

*Stop the athan* and the × on the other screens close only that screen; the
screens after it still come.

## Large text

Settings → Display → *Large text* sets the times big enough to read from
across a room, in every theme, on a tablet or a phone in either orientation:

- **Classic** and **Calligraphy**: a timetable of the day (Fajr, Sunrise,
  Dhuhr, Asr, Maghrib, Isha) with the current time highlighted and the time
  left to the next; Classic keeps the red medallion for the next one.
- **Kids**: "It's time for" and "Next is" in the clouds, the five times on
  the cards.
- **Gallery**: the clock and the next prayer over the photo, the five times
  along the foot.
- **Night**: a larger clock with Fajr and the last third of the night.

During Fajr the next time shown is sunrise. The large views leave out the
iqamah times, the verse/hadith/dua of the day and the taglines; they keep
the weather, the makruh notice and, in Classic, Calligraphy and Kids, the
Jumu'ah times on Fridays. The athan
screens get a larger headline and countdown label.

## Photos and backgrounds

All photographs form one library: 52 bundled photos plus any you add from
the tablet. The Gallery theme rotates through it, and each part of the day
(Fajr, Sunrise & Duha, Dhuhr & Jumu'ah, Asr, Maghrib, Isha, Night & Tahajjud)
has its own set of backgrounds for the calligraphy theme and the athan
screen, showing a different one each day. Parts of the day that share
photos show different ones on the same day.

- **Settings → Backgrounds** shows each part of the day's set, starting with
  today's photo and then the days after it. *Choose photos* opens the whole
  library: tap photos to add or remove them, *Select all* or *Deselect all*
  for the whole library or one group, open one full screen to see it behind
  that prayer's calligraphy, add your own photos, or go back to the suggested
  pair. *Select all* at the top takes every photo, including ones you add
  later. With nothing chosen, the suggested photos show.
- **Settings → Preview → Gallery** shows every photo, which prayers use it,
  and a *Your Photos* area for adding and deleting your own. Opening a photo
  shows chips for each part of the day, to make it a background there.

Museum objects (manuscripts, tiles, lamps) are shown whole over a blurred copy
of themselves; on the calligraphy theme they sit in the space left of the
clock. Your photos are shown whole when they are portrait or nearly square.

Settings → Display → *Motion: Calm* stops the slow photo zoom, light rays and
drifting clouds for slower tablets.

Greetings appear in calligraphy on their days: Eid Mubarak (1–3 Shawwal,
10–13 Dhu al-Hijjah), Ramadan Kareem through Ramadan, Jumu'ah Mubarak on
Fridays.

Also: Jumu'ah times (Friday Dhuhr becomes Jumu'ah), Duha and sunrise screens,
an optional Tahajjud athan at the start of the last third of the night, a notice
during the makruh times, Ramadan countdowns to suhoor and iftar with the iftar
dua, and the Hijri date with a day adjustment.

## Setting up the tablet

1. Install **Fully Kiosk Browser** (Android).
2. Set the start URL to `https://adhan-clock-fs.web.app`.
3. In Fully's settings enable:
   - *Web Content Settings → Autoplay Audio* (the athan plays without a tap),
   - *Advanced Web Settings → Enable JavaScript Interface* (night dimming of the backlight),
   - *Device Management → Keep Screen On* and *Launch on Boot*,
   - *Web Content Settings → Enable Geolocation* (for "Use this tablet's location").
4. Open the page, choose the location, then tap the faint gear on the left edge
   to adjust the calculation method, iqamah offsets, Jumu'ah, sounds and
   themes.

**Settings → Preview** shows everything without waiting:

- *Moments* jumps to any athan sequence, any part of the day, Jumu'ah, Ramadan
  (suhoor, before iftar, the iftar athan) and both Eids on their real dates;
  the preview bar can fast-forward the clock 60x. A preview ends by itself
  after 20 minutes, and never affects the real athans.
- *Themes*, *Gallery* and *Calligraphy* open every theme, photo and
  calligraphy piece full screen (swipe or arrow keys to browse).

Without Fully Kiosk, use Chrome's *Add to Home screen*: the clock runs full
screen and offline, but after each restart the athan needs one tap to be
allowed to play (a "Tap to enable athan sound" badge appears).

## Development

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # unit tests (schedule state machine, prayer times)
npm run build          # type-check + production build to dist/
npm run test:e2e       # Playwright against the production build
```

Time travel for development: `?now=2026-10-29T12:34:30` starts the clock at a
local time, `&speed=60` runs it 60x faster.

`node tests/visual/shoot.mjs <outDir> 'name=now=2026-10-29T12:50:00;{"dayTheme":"kids"}'`
renders scenarios to PNGs at tablet size (dev server must be running).

### Content and assets

Everything bundled is generated by scripts so it can be rebuilt and checked:

| Asset | Script | Source |
|---|---|---|
| `src/content/*.json` | `uv run scripts/content/build.py` | Quran (Tanzil Uthmani, Saheeh International) and hadith (hadith-api, sahih/hasan only) by reference from `selection.json` |
| `public/audio/` | `uv run scripts/audio/process.py` | Athan recordings, loudness-normalized; synthesized chime |
| `public/calligraphy/` | `uv run scripts/calligraphy/process.py build` | Thuluth calligraphy (prayer names, greetings, gallery pieces) vectorized to SVG masks; words without artwork fall back to the fonts |
| `public/gallery/` | `uv run scripts/gallery/process.py` | The photo library: WebP photos and thumbnails, captions from the source records, the suggested backgrounds for each part of the day (`slots`) and text tones measured for both photo layouts |
| `public/art/rays.webp` | `uv run scripts/art/rays.py` | Light-ray texture |

Credits for photos and recordings are in each folder's `CREDITS.md`.

### Deployment

Every push to `main` runs unit tests, the build and the Playwright suite in
GitHub Actions, then deploys to Firebase Hosting (project `adhan-clock-fs`).
Authentication is keyless: the workflow's OIDC token is exchanged through
Workload Identity Federation for a deployer service account that only this
repository can use.
