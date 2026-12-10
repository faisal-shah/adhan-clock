// Large-text layouts: the same themes with the day's times set big enough to
// read from across a room. No iqamah, daily items or taglines; weather stays.
import { clockFace, durationWords, gregorianLine, hijriLine } from '../../core/calendar';
import type { Photo } from '../../core/media';
import { PERIOD_NAMES, dayMarks, isRamadan, type ClockState, type DayMark } from '../../core/schedule';
import { backgroundFor, settings } from '../../store';
import { Calligraphy, Clock, Crossfade, MakruhBadge, PhotoView, T, WeatherGlyph, dateLine, useWeather } from '../parts';
import { ArtPiece, caption, currentPiece, type Piece } from './GalleryTheme';
import { Cloud, Ground, Star, Sun } from './KidsTheme';
import { STARS } from './NightTheme';

const DAYLIT = new Set(['sunrise', 'duha', 'dhuhr', 'jumuah', 'asr']);

/** `mk` while the makruh notice shows, so the layout can make room for it. */
const mk = (st: ClockState) => (st.makruh && settings.value.makruhBadge ? 'mk' : '');

const nameOf = (m: DayMark) => PERIOD_NAMES[m.name].toUpperCase();

/** A fast ends at this Maghrib or starts at this Fajr: judged by the mark's own day, like the countdowns. */
const fasting = (m: DayMark) => (m.key === 'maghrib' || m.key === 'fajr') && isRamadan(m.at, settings.value);

/** A mark's name where it stands alone: Maghrib is Iftar in Ramadan. */
const heroName = (m: DayMark) => (m.key === 'maghrib' && fasting(m) ? 'IFTAR' : nameOf(m));

const untilNext = (st: ClockState, m: DayMark) => `in ${durationWords(m.at.getTime() - st.now.getTime())}`;

function Weather({ cls }: { cls: string }) {
  const w = useWeather();
  if (!w) return null;
  return (
    <span class={`lg-wx ${cls}`}>
      <WeatherGlyph kind={w.kind} night={w.night} />
      <span>{w.temp}</span>
    </span>
  );
}

/** The small lines under a timetable name: Jumu'ah times, the fast, time left. */
function Notes({ st, m }: { st: ClockState; m: DayMark }) {
  return (
    <>
      {m.name === 'jumuah' && st.jumuah.length > 0 && (
        <em>
          prayer{' '}
          {st.jumuah.map((d, i) => (
            <>
              {i > 0 && ' & '}
              <T d={d} />
            </>
          ))}
        </em>
      )}
      {fasting(m) && <em>{m.key === 'maghrib' ? 'iftar' : 'suhoor ends'}</em>}
      {m.next && <em class="lg-in">{untilNext(st, m)}</em>}
    </>
  );
}

/** All six times, the current one washed, the next one with its time left. */
function Table({ st, cls }: { st: ClockState; cls: string }) {
  return (
    <div class={`lg-table ${cls}`}>
      {dayMarks(st).map((m) => (
        <div class={`lg-row ${m.now ? 'cur' : ''} ${m.next ? 'nxt' : ''}`}>
          <span class="lg-name">
            <span>{nameOf(m)}</span>
            <Notes st={st} m={m} />
          </span>
          <T d={m.at} />
        </div>
      ))}
    </div>
  );
}

/** The five prayers side by side. */
function Five({ st, cls }: { st: ClockState; cls: string }) {
  return (
    <div class={`lg-five ${cls}`}>
      {dayMarks(st)
        .filter((m) => m.key !== 'sunrise')
        .map((m) => (
          <div class={m.now ? 'cur' : m.next ? 'nxt' : ''}>
            <span class="lg-k">{nameOf(m)}</span>
            <T d={m.at} />
          </div>
        ))}
    </div>
  );
}

const nextMark = (st: ClockState) => dayMarks(st).find((m) => m.next)!;

/* --- Classic: the timetable on the page, clock and medallion beside it --- */

export function ClassicLarge({ st }: { st: ClockState }) {
  const next = nextMark(st);
  return (
    <div class={`cl lgx ${mk(st)}`}>
      <div class="cl-pattern" />
      <div class="cl-band" />
      <div class="cl-glow" />
      <Table st={st} cls="cl-table" />
      <div class="cl-side">
        <div class="cl-clock">
          <Clock d={st.now} />
        </div>
        <div class="cl-date">
          <span>{hijriLine(st.hijri)}</span>
          <span class="sep"> | </span>
          <span>{gregorianLine(st.now)}</span>
        </div>
        <Weather cls="cl-wx" />
        <MakruhBadge st={st} />
        <div class="cl-medal lg-medal">
          <svg class="cl-medal-ring" viewBox="0 0 100 100">
            <circle class="dots outer" cx="50" cy="50" r="49" />
            <circle class="dots inner" cx="50" cy="50" r="46.6" />
          </svg>
          <div class="cl-medal-face">
            <div class="cl-medal-sub">NEXT</div>
            <div class="cl-medal-name">{heroName(next)}</div>
            <div class="cl-medal-num">
              <T d={next.at} />
            </div>
            <div class="cl-medal-in">{untilNext(st, next)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --- Calligraphy: the timetable on a scrim over the photo -------------- */

export function CalligraphyLarge({ st, bg: pinned }: { st: ClockState; bg?: Photo }) {
  const s = settings.value;
  const period = st.period.key;
  const bg = pinned ?? backgroundFor(st.period.bg, st.now);
  const tone = bg?.tones.calligraphy ?? 'light';
  return (
    <div class={`ct tone-${tone} p-${st.period.bg} lgx ${mk(st)}`}>
      <div class="ct-photo">
        <Crossfade k={bg?.id ?? st.period.bg} ms={2500}>
          {bg && <PhotoView photo={bg} layout="calligraphy" />}
        </Crossfade>
      </div>
      <div class="ct-scrim" />
      {DAYLIT.has(period) && <div class="ct-flare" />}
      <div class="grain" />
      <div class="ct-lgscrim" />
      <div class="ct-right">
        <div class="ct-clock">
          <Clock d={st.now} />
        </div>
        <div class="ct-date">{dateLine(st.now, st.hijri)}</div>
        <div class="ct-word">
          <Calligraphy word={period} font={s.calligraphyFont} tone={tone === 'light' ? 'gold' : 'ink'} />
        </div>
        <div class="ct-headline rise" key={period}>
          {period === 'sunrise' ? (
            <span class="big">SUNRISE</span>
          ) : (
            <>
              <span class="small">IT'S</span>
              <span class="big">{PERIOD_NAMES[period].toUpperCase()}</span>
              <span class="small">TIME</span>
            </>
          )}
        </div>
        <Weather cls="ct-wx" />
        <MakruhBadge st={st} />
      </div>
      <Table st={st} cls="ct-table" />
    </div>
  );
}

/* --- Kids: now and next in the clouds, the five times on the cards ----- */

export function KidsLarge({ st }: { st: ClockState }) {
  const marks = dayMarks(st);
  const next = marks.find((m) => m.next)!;
  const period = st.period.key;
  const w = useWeather();
  const f = clockFace(st.now, settings.value.clock24h);
  return (
    <div class="kd lgx">
      <Sun />
      <div class="kd-clock">
        <span class="kd-hm">{f.hm}</span>
        {f.ampm && <span class="kd-ampm">{f.ampm}</span>}
      </div>
      <Cloud class="lg-sun">
        <div class="kd-cl-row">
          <span>Sunrise</span>
          <T d={st.today.sunrise} />
        </div>
        <div class="kd-cl-row">
          <span>Sunset</span>
          <T d={st.today.maghrib} />
        </div>
      </Cloud>
      {w && (
        <Cloud class="lg-wxc">
          <div class="kd-weather">
            <WeatherGlyph kind={w.kind} night={w.night} />
            <b>{w.temp}</b>
          </div>
        </Cloud>
      )}
      <Cloud class="lg-now">
        <div class="kd-big">
          <span>{period === 'sunrise' ? 'The sun is rising' : 'It’s time for'}</span>
          <b>{PERIOD_NAMES[period].toUpperCase()}</b>
        </div>
      </Cloud>
      <Cloud class="lg-next">
        <div class="kd-big">
          <span>Next is</span>
          <b>
            {heroName(next)} <T d={next.at} />
          </b>
          <span>{untilNext(st, next)}</span>
        </div>
      </Cloud>
      <div class="kd-cards">
        {marks
          .filter((m) => m.key !== 'sunrise')
          .map((m) => (
            <div class={`kd-card ${m.now ? 'current' : ''}`}>
              {m.now && <Star />}
              <div class="kd-card-name">{nameOf(m)}</div>
              <div class="kd-card-time">
                <T d={m.at} />
              </div>
              {m.name === 'jumuah' && st.jumuah.length > 0 && (
                <div class="kd-card-label">
                  prayer{' '}
                  {st.jumuah.map((d, i) => (
                    <>
                      {i > 0 && ' & '}
                      <T d={d} />
                    </>
                  ))}
                </div>
              )}
            </div>
          ))}
      </div>
      <Ground />
    </div>
  );
}

/* --- Gallery: clock and next over the photo, the five times on glass --- */

export function GalleryLarge({ st, piece: pinned }: { st: ClockState; piece?: Piece }) {
  const piece = pinned ?? currentPiece(st.now);
  const photo = piece?.kind === 'photo' ? piece.photo : null;
  const next = nextMark(st);
  return (
    <div class={`gl ${photo?.fit ?? ''} ${piece?.kind === 'art' ? 'art' : ''} lgx ${mk(st)}`}>
      <Crossfade k={piece?.id ?? 'none'} ms={2500}>
        {piece && (piece.kind === 'photo' ? <PhotoView photo={piece.photo} layout="gallery" /> : <ArtPiece art={piece.art} />)}
      </Crossfade>
      <div class="gl-scrim" />
      <div class="lg-gtop">
        <div class="gl-clock">
          <Clock d={st.now} />
        </div>
        <div class="lg-gdate">
          {dateLine(st.now, st.hijri)}
          <Weather cls="gl-wx" />
        </div>
        <div class="lg-gnext">
          <span class="lg-k">NEXT</span>
          <span>{heroName(next)}</span>
          <T d={next.at} />
        </div>
        <div class="lg-gin">{untilNext(st, next)}</div>
        <MakruhBadge st={st} />
      </div>
      {piece && (
        <div class="lg-gcap" key={piece.id}>
          {caption(piece).title}
        </div>
      )}
      <Five st={st} cls="gl-five" />
    </div>
  );
}

/* --- Night: a dim clock, the next athan and the last third ------------- */

export function NightLarge({ st }: { st: ClockState }) {
  const bg = backgroundFor('night', st.now);
  const minute = st.now.getHours() * 60 + st.now.getMinutes();
  // Slow drift so nothing stays lit on the same pixels all night.
  const dx = Math.sin(minute / 23) * 3;
  const dy = Math.cos(minute / 31) * 2;
  const next = nextMark(st);
  return (
    <div class="nt lgx">
      {bg && <img class="nt-photo" src={bg.url} alt="" />}
      <div class="nt-sky">
        {STARS.map((x) => (
          <i
            style={{
              left: `${x.x}%`,
              top: `${x.y}%`,
              width: `${x.s}rem`,
              height: `${x.s}rem`,
              opacity: x.o,
              animationDelay: `${-x.d}s`,
            }}
          />
        ))}
      </div>
      <div class="nt-lg" style={{ transform: `translate(${dx}rem, ${dy}rem)` }}>
        <div class="nt-clock">
          <Clock d={st.now} />
        </div>
        <div class="nt-date">{dateLine(st.now, st.hijri)}</div>
        <div class="nt-lgrow">
          <div>
            <span class="lg-k">{st.countdown.kind === 'suhoor' ? 'SUHOOR ENDS' : nameOf(next)}</span>
            <T d={next.at} />
            <span class="lg-sub">{untilNext(st, next)}</span>
          </div>
          <div>
            <span class="lg-k">LAST THIRD</span>
            <T d={st.tahajjud} />
          </div>
        </div>
      </div>
    </div>
  );
}
