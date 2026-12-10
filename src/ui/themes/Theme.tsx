import type { Photo } from '../../core/media';
import type { ClockState } from '../../core/schedule';
import type { ThemeKey } from '../../core/settings';
import { settings } from '../../store';
import { CalligraphyTheme } from './CalligraphyTheme';
import { ClassicTheme } from './ClassicTheme';
import { GalleryTheme, type Piece } from './GalleryTheme';
import { KidsTheme } from './KidsTheme';
import { CalligraphyLarge, ClassicLarge, GalleryLarge, KidsLarge, NightLarge } from './LargeThemes';
import { NightTheme } from './NightTheme';

/** A theme in the chosen text size. */
export function Theme({ theme, st }: { theme: ThemeKey; st: ClockState }) {
  const large = settings.value.largeText;
  switch (theme) {
    case 'classic':
      return large ? <ClassicLarge st={st} /> : <ClassicTheme st={st} />;
    case 'kids':
      return large ? <KidsLarge st={st} /> : <KidsTheme st={st} />;
    case 'night':
      return large ? <NightLarge st={st} /> : <NightTheme st={st} />;
    case 'gallery':
      return <GalleryView st={st} />;
    default:
      return <CalligraphyView st={st} />;
  }
}

/** The calligraphy theme; `bg` pins its background. */
export function CalligraphyView({ st, bg }: { st: ClockState; bg?: Photo }) {
  return settings.value.largeText ? <CalligraphyLarge st={st} bg={bg} /> : <CalligraphyTheme st={st} bg={bg} />;
}

/** The gallery theme; `piece` pins what it shows. */
export function GalleryView({ st, piece }: { st: ClockState; piece?: Piece }) {
  return settings.value.largeText ? <GalleryLarge st={st} piece={piece} /> : <GalleryTheme st={st} piece={piece} />;
}
