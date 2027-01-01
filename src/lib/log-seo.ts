/**
 * Titles and descriptions for the log pages, as link previews and search
 * results show them. Each is written from the year's own data — the films,
 * cities and artists by name — the way photo-seo.ts describes a photoset.
 * A preview shows only the first forty-odd characters of a description, so
 * the names come first. Pure functions; log-pages.ts fetches what they need.
 */
import { canonicalCity } from './archive';

const AUTHOR = 'Dinakar Tumu';
const n = (v: number) => v.toLocaleString('en-US');
const plural = (v: number, one: string, many: string) => `${n(v)} ${v === 1 ? one : many}`;

export type LogSection = 'movies' | 'activities' | 'listening' | 'places';

/** What a section has to say about one year. */
export interface YearMeta {
  /** The year's headline number, e.g. "62 films" — for the title and /log. */
  figure: string;
  description: string;
}

export interface PageMeta {
  title: string;
  description: string;
  /** Site path of the page's preview collage, when the year has one. */
  image?: string;
}

const NAMES: Record<LogSection, string> = {
  movies: 'Movies',
  activities: 'Activities',
  listening: 'Listening',
  places: 'Places',
};

/** What a page says when its year has nothing to describe. */
const PLAIN: Record<LogSection, string> = {
  movies: `What ${AUTHOR} has been watching: a diary of films with ratings.`,
  activities: `${AUTHOR}'s activity log: runs, walks and rides, mapped by city.`,
  listening: `What ${AUTHOR} has been listening to: top artists, albums and tracks.`,
  places: `Where ${AUTHOR} has been: check-ins by city, with the places visited most.`,
};

/** "A, B and C", or "A, B, C and 59 other films" when `total` runs past the names. */
export function nameList(names: string[], total: number, one: string, many: string): string {
  const rest = total - names.length;
  if (rest > 0) return `${names.join(', ')} and ${plural(rest, `other ${one}`, `other ${many}`)}`;
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** "A, B, C and more" when the list is known to be cut short, else "A, B and C". */
const openList = (names: string[], more: boolean) =>
  more ? `${names.join(', ')} and more` : nameList(names, names.length, '', '');

export interface MetaWatch {
  title: string;
  rating: number | null;
  genres: string[];
}

/**
 * A year's films, each once, best rated first and the most recent first among
 * equals. `watches` arrive newest first. The order the description names them
 * in and the preview collage lays them out in.
 */
export function rankFilms<T extends { title: string; rating: number | null }>(watches: T[]): T[] {
  return [...new Map(watches.map((w) => [w.title, w])).values()]
    .map((w, i) => ({ w, i }))
    .sort((a, b) => (b.w.rating ?? -1) - (a.w.rating ?? -1) || a.i - b.i)
    .map(({ w }) => w);
}

/**
 * "Sinners, Anora, Tourist Family and 59 other films, watched in 2025 by
 * Dinakar Tumu. Mostly drama and thriller; average rating 3.6 of 5."
 * The films named are the best rated, the most recent first among equals;
 * `watches` arrive newest first.
 */
export function moviesYearMeta(year: number, watches: MetaWatch[]): YearMeta | null {
  if (watches.length === 0) return null;
  const films = rankFilms(watches);
  const picks = films.slice(0, 3).map((w) => w.title);

  const genreCounts = new Map<string, number>();
  for (const w of watches) for (const g of w.genres) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
  const genres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([g]) => g.toLowerCase());
  const rated = watches.filter((w) => w.rating != null);
  const average = rated.length
    ? (rated.reduce((sum, w) => sum + (w.rating as number), 0) / rated.length).toFixed(1)
    : null;
  const extras = [
    genres.length ? `Mostly ${genres.join(' and ')}` : null,
    average ? `${genres.length ? 'a' : 'A'}verage rating ${average} of 5` : null,
  ].filter(Boolean);

  return {
    figure: plural(watches.length, 'film', 'films'),
    description:
      `${nameList(picks, films.length, 'film', 'films')}, watched in ${year} by ${AUTHOR}.` +
      (extras.length ? ` ${extras.join('; ')}.` : ''),
  };
}

export interface MetaActivity {
  distanceMi: number;
  durationS: number;
}
export interface MetaCity {
  title: string;
  activities: number;
}

/**
 * "Goa, Bengaluru, Dharamshala and 5 other cities: 143 activities over 412
 * miles in 2025, by Dinakar Tumu. 160 hours on the move; longest outing 13.1
 * miles." Cities are the ones the page maps, busiest first.
 */
export function activitiesYearMeta(
  year: number,
  activities: MetaActivity[],
  cities: MetaCity[]
): YearMeta | null {
  if (activities.length === 0) return null;
  const miles = Math.round(activities.reduce((sum, a) => sum + a.distanceMi, 0));
  const hours = Math.round(activities.reduce((sum, a) => sum + a.durationS, 0) / 3600);
  const longest = Math.max(...activities.map((a) => a.distanceMi));
  const busiest = cities
    .slice()
    .sort((a, b) => b.activities - a.activities)
    .slice(0, 3)
    .map((c) => c.title);

  const count = plural(activities.length, 'activity', 'activities');
  const tally = miles > 0 ? `${count} over ${plural(miles, 'mile', 'miles')}` : count;
  const where = busiest.length ? `${nameList(busiest, cities.length, 'city', 'cities')}: ` : '';
  const extras = [
    hours > 0 ? `${plural(hours, 'hour', 'hours')} on the move` : null,
    longest > 0 ? `longest outing ${plural(Math.round(longest * 10) / 10, 'mile', 'miles')}` : null,
  ].filter((e): e is string => e !== null);
  const tail = extras.join('; ');

  return {
    figure: miles > 0 ? plural(miles, 'mile', 'miles') : count,
    description:
      `${where}${tally} in ${year}, by ${AUTHOR}.` +
      (tail ? ` ${tail[0].toUpperCase()}${tail.slice(1)}.` : ''),
  };
}

export interface MetaTop {
  name: string;
  detail: string;
}

/**
 * "Anirudh Ravichander, A.R. Rahman, Radiohead and more: 18,204 plays in
 * 2025, by Dinakar Tumu. Most played album: Coolie, by Anirudh Ravichander."
 * Both lists are the year's top lists, most played first.
 */
export function listeningYearMeta(
  year: number,
  totalPlays: number,
  artists: MetaTop[],
  albums: MetaTop[]
): YearMeta | null {
  if (totalPlays === 0) return null;
  const figure = plural(totalPlays, 'play', 'plays');
  const names = artists.slice(0, 3).map((a) => a.name);
  const lead = names.length ? `${openList(names, artists.length > 3)}: ` : '';
  const [album] = albums;
  return {
    figure,
    description:
      `${lead}${figure} in ${year}, by ${AUTHOR}.` +
      (album ? ` Most played album: ${album.name}${album.detail ? `, by ${album.detail}` : ''}.` : ''),
  };
}

export interface MetaCount {
  name: string;
  count: number;
}

/**
 * "Bengaluru, Goa, Dharamshala and more: 310 check-ins in 2025, by Dinakar
 * Tumu. Mostly Coffee Shop, Airport and Hotel." `cities` and `categories` are
 * the API's capped top lists, so how many cities there were in all is unknown.
 */
export function placesYearMeta(
  year: number,
  checkins: number,
  cities: MetaCount[],
  categories: MetaCount[]
): YearMeta | null {
  if (checkins === 0) return null;
  const merged = new Map<string, number>();
  for (const c of cities) {
    const name = canonicalCity(c.name);
    merged.set(name, (merged.get(name) ?? 0) + c.count);
  }
  const ranked = [...merged.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  const figure = plural(checkins, 'check-in', 'check-ins');
  const lead = ranked.length ? `${openList(ranked.slice(0, 3), ranked.length > 3)}: ` : '';
  const kinds = categories.slice(0, 3).map((c) => c.name);
  return {
    figure,
    description:
      `${lead}${figure} in ${year}, by ${AUTHOR}.` +
      (kinds.length ? ` Mostly ${nameList(kinds, kinds.length, '', '')}.` : ''),
  };
}

/** A year page: "Movies 2025: 62 films · Dinakar Tumu" over the year's description. */
export function yearPageMeta(section: LogSection, year: number, meta: YearMeta | null): PageMeta {
  return meta
    ? { title: `${NAMES[section]} ${year}: ${meta.figure} · ${AUTHOR}`, description: meta.description }
    : { title: `${NAMES[section]} ${year} · ${AUTHOR}`, description: PLAIN[section] };
}

/**
 * A section's front page, which shows the current year. Until that year has
 * anything in it — early January — the description is last year's, which
 * names its own year, under a title that names none.
 */
export function indexPageMeta(
  section: LogSection,
  year: number,
  current: YearMeta | null,
  previous: YearMeta | null
): PageMeta {
  if (current) return yearPageMeta(section, year, current);
  return {
    title: `${NAMES[section]} · ${AUTHOR}`,
    description: previous?.description ?? PLAIN[section],
  };
}

/** /log: "2025 in numbers: 412 miles, 62 films, 18,204 plays and 310 check-ins. …" */
export function logPageMeta(year: number, figures: string[]): PageMeta {
  const about = `Where ${AUTHOR} walked, what he watched and listened to, and where he went.`;
  return {
    title: `Log · ${AUTHOR}`,
    description: figures.length
      ? `${year} in numbers: ${nameList(figures, figures.length, '', '')}. ${about}`
      : about,
  };
}
