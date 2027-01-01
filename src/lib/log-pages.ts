/**
 * Fetches what log-seo.ts needs to describe a log page. Every request here is
 * one the page's own component makes too, spelled identically, so it is
 * answered from rewindFetch's memo and costs the build nothing.
 */
import { POSTER_GRIDS, SQUARE_GRIDS, pickGrid, type Grid, type Tile } from './collage';
import {
  activitiesYearMeta,
  indexPageMeta,
  listeningYearMeta,
  logPageMeta,
  moviesYearMeta,
  placesYearMeta,
  rankFilms,
  yearPageMeta,
  type LogSection,
  type MetaCity,
  type PageMeta,
  type YearMeta,
} from './log-seo';
import {
  LISTENING_FIRST_YEAR,
  fetchYearActivities,
  fetchYearWatches,
  monthRanges,
  rewindFetch,
  shapePlacesStats,
  shapeRunningYears,
  shapeTopList,
  shapeTrends,
  wideTrendsPath,
  yearHeadline,
  yearRangeQuery,
} from './rewind';

type TrendsJson = Parameters<typeof shapeTrends>[0];
type TopListJson = Parameters<typeof shapeTopList>[0];

/** Entries a year has, from the section's wide trends probe. */
async function trendTotal(domain: 'watching' | 'places', year: number): Promise<number> {
  const now = new Date();
  const trends = await rewindFetch<TrendsJson>(wideTrendsPath(domain, now.getUTCFullYear()));
  return shapeTrends(trends, year, now).reduce((sum, p) => sum + p.value, 0);
}

const cityFiles = import.meta.glob<{ default: { cities: MetaCity[] } }>(
  '../data/movement-maps/*.json',
  { eager: true }
);

const LOADERS: Record<LogSection, (year: number) => Promise<YearMeta | null>> = {
  async movies(year) {
    if ((await trendTotal('watching', year)) === 0) return null;
    return moviesYearMeta(year, await fetchYearWatches(year));
  },

  async activities(year) {
    const summaries = shapeRunningYears(
      await rewindFetch<Parameters<typeof shapeRunningYears>[0]>('/v1/running/stats/years')
    );
    if (!summaries.some((s) => s.year === year)) return null;
    const cities = cityFiles[`../data/movement-maps/${year}.json`]?.default.cities ?? [];
    return activitiesYearMeta(year, await fetchYearActivities(year), cities);
  },

  async listening(year) {
    if (year < LISTENING_FIRST_YEAR) return null;
    const { totalPlays } = yearHeadline(
      await rewindFetch<Parameters<typeof yearHeadline>[0]>(`/v1/listening/year/${year}`)
    );
    if (totalPlays === 0) return null;
    const [{ from, to }] = monthRanges(year, new Date());
    const q = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const [artists, albums] = await Promise.all([
      rewindFetch<TopListJson>(`/v1/listening/top/artists?${q}&limit=12`).then(shapeTopList),
      rewindFetch<TopListJson>(`/v1/listening/top/albums?${q}&limit=12`).then(shapeTopList),
    ]);
    return listeningYearMeta(year, totalPlays, artists, albums);
  },

  async places(year) {
    const checkins = await trendTotal('places', year);
    if (checkins === 0) return null;
    const stats = shapePlacesStats(
      await rewindFetch<Parameters<typeof shapePlacesStats>[0]>(
        `/v1/places/stats?${yearRangeQuery(year)}`
      )
    );
    return placesYearMeta(year, checkins, stats.topCities, stats.topCategories);
  },
};

/** The sections whose pages get a collage as their preview picture. */
export type CollageSection = 'movies' | 'listening';
export const COLLAGE_SECTIONS: CollageSection[] = ['movies', 'listening'];

export interface Collage {
  /** Site path the collage is served at. */
  path: string;
  grid: Grid;
  tiles: Tile[];
}

const toTile = (image: { url: string; dominantColor: string } | null): Tile[] =>
  image ? [{ url: image.url, color: image.dominantColor }] : [];

/**
 * A year's preview collage: its best rated films' posters, or its most played
 * artists' pictures. Null when the year has too few pictures to fill a grid.
 */
export async function yearCollage(section: CollageSection, year: number): Promise<Collage | null> {
  let tiles: Tile[];
  let grids: Grid[];
  if (section === 'movies') {
    if ((await trendTotal('watching', year)) === 0) return null;
    tiles = rankFilms(await fetchYearWatches(year)).flatMap((w) => toTile(w.image));
    grids = POSTER_GRIDS;
  } else {
    if (year < LISTENING_FIRST_YEAR) return null;
    const [{ from, to }] = monthRanges(year, new Date());
    const q = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const artists = await rewindFetch<TopListJson>(`/v1/listening/top/artists?${q}&limit=12`).then(shapeTopList);
    tiles = artists.flatMap((a) => toTile(a.image));
    grids = SQUARE_GRIDS;
  }
  const grid = pickGrid(tiles.length, grids);
  return grid && { path: `/og/${section}/${year}.jpg`, grid, tiles };
}

const isCollageSection = (section: LogSection): section is CollageSection =>
  (COLLAGE_SECTIONS as LogSection[]).includes(section);

const collagePath = async (section: LogSection, year: number) =>
  isCollageSection(section) ? (await yearCollage(section, year))?.path : undefined;

/** Title, description and preview picture for /{section}/{year}/. */
export async function yearPage(section: LogSection, year: number): Promise<PageMeta> {
  return {
    ...yearPageMeta(section, year, await LOADERS[section](year)),
    image: await collagePath(section, year),
  };
}

/**
 * Title, description and preview picture for /{section}/, which shows the
 * current year — or last year's, until this one has something in it.
 */
export async function indexPage(section: LogSection): Promise<PageMeta> {
  const year = new Date().getUTCFullYear();
  const current = await LOADERS[section](year);
  const previous = current ? null : await LOADERS[section](year - 1);
  return {
    ...indexPageMeta(section, year, current, previous),
    image: (await collagePath(section, year)) ?? (await collagePath(section, year - 1)),
  };
}

/** Title and description for /log: the latest year with anything in it. */
export async function logPage(): Promise<PageMeta> {
  // The order the sections are listed in everywhere (ARCHIVE_SECTIONS).
  const sections: LogSection[] = ['activities', 'movies', 'listening', 'places'];
  const currentYear = new Date().getUTCFullYear();
  for (const year of [currentYear, currentYear - 1]) {
    const figures: string[] = [];
    for (const section of sections) {
      const meta = await LOADERS[section](year);
      if (meta) figures.push(meta.figure);
    }
    if (figures.length) return logPageMeta(year, figures);
  }
  return logPageMeta(currentYear, []);
}
