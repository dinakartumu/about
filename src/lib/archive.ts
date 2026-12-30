/**
 * Pure geometry and colour helpers behind the archive pages' signature
 * artifacts: the listening record, the album spines, and the places stamps. Everything here is deterministic and
 * runs at build time, so the pages ship static SVG.
 */

export type Point = [number, number];

const round1 = (v: number) => Math.round(v * 10) / 10;

// --- Colour -----------------------------------------------------------------

/** Stable 0..359 hue for a string — the fallback when an item has no artwork. */
export function hashHue(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 360;
}

/** Stable value in [0, 1) for a string, independent of hashHue's modulus. */
export function hashUnit(text: string): number {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return (h % 10000) / 10000;
}

function hexToHsl(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s * 100, l * 100];
}

/**
 * Pull an artwork colour into a band that reads on both the dark and the light
 * theme: lightness clamped to 42–62%, saturation to 30–70%. Artwork dominants
 * are often near-black or washed out, which would vanish on one theme or the
 * other. Anything unparseable, or with no colour to speak of (greys, and the
 * near-black placeholder used when no colour was extracted), falls back to a
 * hue hashed from `seed`.
 */
export function tuneColor(hex: string | null | undefined, seed: string): string {
  const hsl = hex ? hexToHsl(hex) : null;
  if (!hsl) return `hsl(${hashHue(seed)} 45% 52%)`;
  const [h, s, l] = hsl;
  // A grey has no hue of its own: forcing saturation onto it would paint every
  // black, white and grey artwork the same red (hue 0). Hash one from the seed.
  // Judged by chroma, not HSL saturation, which reads high for a near-black
  // with the faintest tint.
  const chroma = (s / 100) * (1 - Math.abs((2 * l) / 100 - 1));
  if (chroma < 0.06) return `hsl(${hashHue(seed)} 45% 52%)`;
  const sat = Math.min(70, Math.max(30, s));
  const light = Math.min(62, Math.max(42, l));
  return `hsl(${Math.round(h)} ${Math.round(sat)}% ${Math.round(light)}%)`;
}

// --- Listening --------------------------------------------------------------

function polar(cx: number, cy: number, r: number, deg: number): Point {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [round1(cx + r * Math.cos(rad)), round1(cy + r * Math.sin(rad))];
}

/** A ring segment between two radii and two clock angles (0° = 12 o'clock). */
export function annularSector(
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number
): string {
  const [x0, y0] = polar(cx, cy, r1, a0);
  const [x1, y1] = polar(cx, cy, r1, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${x0},${y0} A${r1},${r1} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${large} 0 ${x3},${y3} Z`;
}

export interface RecordSlice {
  name: string;
  value: number;
  color: string;
}

export interface RecordMonthInput {
  total: number;
  slices: RecordSlice[]; // ranked, largest first
}

export interface RecordSegment {
  name: string;
  value: number;
  color: string | null; // null = the unnamed remainder
  d: string;
}

export interface RecordMonth {
  monthIndex: number;
  total: number;
  /** The whole wedge, label to rim — the month's hit area. */
  hit: string;
  segments: RecordSegment[];
}

export interface RecordOptions {
  size: number;
  inner: number; // radius of the label, where the grooves begin
  outer: number; // radius of the rim
  gapDeg?: number;
}

/**
 * The listening record: twelve 30° wedges clockwise from 12 o'clock, one per
 * month. A wedge's length from the label is that month's plays relative to the
 * busiest month; it is banded outward by artist, in rank order, with whatever
 * the named artists don't account for as a final unnamed band.
 */
export function recordMonths(months: RecordMonthInput[], opts: RecordOptions): RecordMonth[] {
  const { size, inner, outer, gapDeg = 1.2 } = opts;
  const c = size / 2;
  const peak = Math.max(0, ...months.map((m) => m.total));
  return months.map((month, i) => {
    const a0 = i * 30 + gapDeg / 2;
    const a1 = (i + 1) * 30 - gapDeg / 2;
    const hit = annularSector(c, c, inner, outer, a0, a1);
    if (peak === 0 || month.total <= 0) {
      return { monthIndex: i, total: month.total, hit, segments: [] };
    }
    const length = (month.total / peak) * (outer - inner);
    const segments: RecordSegment[] = [];
    let r = inner;
    let named = 0;
    for (const slice of month.slices) {
      const value = Math.min(slice.value, month.total - named);
      if (value <= 0) break;
      const next = r + (value / month.total) * length;
      segments.push({
        name: slice.name,
        value,
        color: slice.color,
        d: annularSector(c, c, r, next, a0, a1),
      });
      r = next;
      named += value;
    }
    const rest = month.total - named;
    if (rest > 0) {
      segments.push({
        name: 'Everything else',
        value: rest,
        color: null,
        d: annularSector(c, c, r, inner + length, a0, a1),
      });
    }
    return { monthIndex: i, total: month.total, hit, segments };
  });
}

/**
 * Spine widths for the album shelf: proportional to plays, floored so the
 * thinnest spine still fits its rotated title.
 */
export function spineWidths(plays: number[], min = 26, max = 64): number[] {
  const peak = Math.max(0, ...plays);
  if (peak === 0) return plays.map(() => min);
  return plays.map((p) => Math.round(min + (p / peak) * (max - min)));
}

// --- Places -----------------------------------------------------------------

export interface CityCount {
  name: string;
  count: number;
}

export interface VenueCount {
  name: string;
  city: string | null;
  count: number;
  icon: string | null;
}

export interface CityChapter {
  name: string;
  count: number;
  venues: VenueCount[];
}

/**
 * Spellings the check-in source uses for one city. Foursquare records the name
 * the venue was created with, so a renamed city shows up twice.
 */
export const CITY_ALIASES: Record<string, string> = {
  Bangalore: 'Bengaluru',
  Dharamsala: 'Dharamshala',
  'McLeod Ganj': 'Dharamshala',
  Puducherry: 'Pondicherry',
  Benares: 'Varanasi',
  Banaras: 'Varanasi',
  Madras: 'Chennai',
  Bombay: 'Mumbai',
  Mangaluru: 'Mangalore',
  Panaji: 'Panjim',
};

export const canonicalCity = (name: string) => CITY_ALIASES[name] ?? name;

/**
 * City chapters, busiest first: alias spellings merged, each city carrying the
 * year's top venues that fall inside it. Venues come from a capped top list,
 * so a quiet city can legitimately have none.
 */
export function cityChapters(cities: CityCount[], venues: VenueCount[]): CityChapter[] {
  const byCity = new Map<string, CityChapter>();
  for (const city of cities) {
    const name = canonicalCity(city.name);
    const chapter = byCity.get(name) ?? { name, count: 0, venues: [] };
    chapter.count += city.count;
    byCity.set(name, chapter);
  }
  for (const venue of venues) {
    if (!venue.city) continue;
    byCity.get(canonicalCity(venue.city))?.venues.push(venue);
  }
  return [...byCity.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** A stamp's tilt in degrees, -7..7, fixed per city so rebuilds don't reshuffle. */
export function stampTilt(name: string): number {
  return Math.round((hashUnit(name) * 14 - 7) * 10) / 10;
}

/**
 * The log's sections, in the order they are listed everywhere: the nav's
 * single Log entry, the /log index, and the switcher on each page. Site links
 * end in a slash: without it Cloudflare Pages answers with a redirect first.
 */
export const ARCHIVE_SECTIONS = [
  { title: 'Movement', href: '/activities/' },
  { title: 'Cinema', href: '/movies/' },
  { title: 'Music', href: '/listening/' },
  { title: 'Places', href: '/places/' },
] as const;

/** True for /log and every page under a section. */
export const inArchive = (pathname: string) =>
  ['/log/', ...ARCHIVE_SECTIONS.map((s) => s.href)].some((href) => `${pathname}/`.startsWith(href));

/**
 * One list out of a year's top list and its months' top lists. The year list
 * is short (ten entries), so the months reach places it leaves out: an entry
 * takes the larger of its year figure and the sum of its monthly ones.
 * `normalise` folds aliases before `keyOf` groups them. Counts are a floor,
 * not a total — an entry that never made a month's list is still missing.
 * Sorted by count, largest first.
 */
export function mergeTopLists<T extends { count: number }>(
  yearList: T[],
  monthLists: T[][],
  keyOf: (item: T) => string,
  normalise: (item: T) => T = (item) => item
): T[] {
  const tally = (lists: T[][]) => {
    const sums = new Map<string, T>();
    for (const list of lists) {
      for (const raw of list) {
        const item = normalise(raw);
        const key = keyOf(item);
        const seen = sums.get(key);
        sums.set(key, seen ? { ...seen, count: seen.count + item.count } : { ...item });
      }
    }
    return sums;
  };
  const sums = tally(monthLists);
  for (const [key, item] of tally([yearList])) {
    const seen = sums.get(key);
    if (!seen || item.count > seen.count) sums.set(key, item);
  }
  return [...sums.values()].sort((x, y) => y.count - x.count);
}

/**
 * An id fragment for a place name: "São Paulo" → "sao-paulo". A name with no
 * Latin letters at all would come out empty, so it falls back to `fallback`.
 */
export function placeSlug(name: string, fallback: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || fallback;
}
