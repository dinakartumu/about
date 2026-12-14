/**
 * Walk routes for a photoset, drawn over a Mapbox basemap.
 *
 * A photoset gathered on foot has a shape: the streets actually walked while
 * the photos were taken. Berkeley's 36 walks trace the flats' grid, the tangle
 * of hill roads and the campus — so the map is the ground those photos came
 * from, not decoration.
 *
 * The basemap is a Mapbox Static Images PNG, fetched once by
 * scripts/build-walk-maps.mjs and served from R2 like any photo. The routes are
 * SVG paths laid over it. Nothing here runs in the browser and no Mapbox token
 * reaches the client: the image is already ours by the time the page builds.
 *
 * Alignment depends on projecting exactly the way Mapbox does — Web Mercator
 * against 512px tiles, about an explicit center and zoom. Get that right and
 * the traces land on the street centrelines; get it subtly wrong and the whole
 * network sits skewed. Hence mercatorX/mercatorY being tested directly.
 */

/** Mapbox GL styles are 512px-tiled; zoom is defined against that, not 256. */
const TILE_SIZE = 512;

/** Sports done on foot — they get the accent stroke and the on-foot wording. */
export const FOOT_SPORTS = new Set(['Walk', 'Hike', 'Run', 'TrailRun', 'VirtualRun']);

/**
 * Default when a set says nothing: however the place was covered on foot.
 *
 * Walk-only was too narrow and quietly dropped real ground — Dharamshala's
 * hikes, and twenty of La Mesa's runs. A hill town is hiked and a suburb is
 * run; both are the same act of moving through the place the photos came from.
 */
export const DEFAULT_SPORTS = [...FOOT_SPORTS];

/** A set asking for every activity it can find, however it was moved through. */
export const ALL_SPORTS = 'all';

/**
 * Below this a map is a lonely squiggle rather than a portrait of a place.
 * Mileage carries most of the judgement — Fremont has four walks totalling
 * under five miles and reads as noise, while Varanasi has four totalling
 * sixteen and is a real portrait of a compact old city. The walk count only
 * has to rule out a single line pretending to be a map.
 */
export const MIN_WALKS = 3;
export const MIN_MILES = 10;

/** Simplification tolerance in output pixels — visually lossless, ~3x smaller. */
export const SIMPLIFY_TOLERANCE = 0.5;

export type LatLng = [number, number];
export type Point = [number, number];

export interface WalkActivity {
  sport_type: string;
  city: string | null;
  state?: string | null;
  /** Google encoded polyline; absent on indoor activities. */
  polyline: string | null;
  distance_mi: number;
  /** ISO 8601 start time. */
  date: string;
  /** How long it lasted, in seconds. Older records may lack it. */
  duration_s?: number | null;
}

export interface SportTally {
  sport: string;
  count: number;
  miles: number;
}

export interface RoutePath {
  d: string;
  /** Drives both the stroke colour and, in aggregate, the page's wording. */
  foot: boolean;
}

export interface WalkMap {
  /** Basemap centre, [lat, lng] — what the Static Images request was made at. */
  center: LatLng;
  zoom: number;
  width: number;
  height: number;
  /** One SVG path per activity, in the basemap's pixel space. */
  paths: RoutePath[];
  /** Per-sport counts, largest first — the stats line and its legend. */
  breakdown: SportTally[];
  /** True when every matched activity was on foot: "Around X" otherwise. */
  footOnly: boolean;
  /** True when all of it was walking, so "mi walked" is literally accurate. */
  walkOnly: boolean;
  activities: number;
  miles: number;
  /** Calendar months touched, inclusive. */
  months: number;
  /** When each activity ran, oldest first: what the set's soundtrack reads. */
  walks: { from: string; to: string }[];
}

/** Horizontal Web Mercator world pixel for a longitude at `zoom`. */
export function mercatorX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * 2 ** zoom;
}

/** Vertical Web Mercator world pixel for a latitude at `zoom`. */
export function mercatorY(lat: number, zoom: number): number {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE_SIZE * 2 ** zoom;
}

/**
 * Ramer-Douglas-Peucker. Drops points within `tolerance` of the line between
 * the survivors, so straight blocks collapse to two points while corners and
 * switchbacks keep their detail.
 */
export function simplify(points: Point[], tolerance: number): Point[] {
  if (points.length < 3 || tolerance <= 0) return points;

  const first = points[0];
  const last = points[points.length - 1];

  // Squared perpendicular distance to the segment: comparisons only, so the
  // square roots would be wasted work.
  const distSq = (p: Point): number => {
    let [x, y] = first;
    const dx = last[0] - x;
    const dy = last[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) [x, y] = last;
      else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    return (p[0] - x) ** 2 + (p[1] - y) ** 2;
  };

  let worst = 0;
  let worstAt = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distSq(points[i]);
    if (d > worst) {
      worst = d;
      worstAt = i;
    }
  }

  if (worst <= tolerance * tolerance) return [first, last];
  return [
    ...simplify(points.slice(0, worstAt + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(worstAt), tolerance),
  ];
}

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export function boundsOf(routes: LatLng[][]): Bounds | null {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const route of routes) {
    for (const [lat, lng] of route) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
  }
  return Number.isFinite(minLat) ? { minLat, maxLat, minLng, maxLng } : null;
}

/**
 * Highest zoom (quarter steps, as Mapbox accepts) at which `bounds` still fits
 * inside width x height less padding. Quarter steps rather than integers
 * because a whole zoom level doubles the scale — too coarse to frame well.
 */
export function fitZoom(bounds: Bounds, width: number, height: number, padding: number): number {
  for (let z = 20; z >= 1; z -= 0.25) {
    const w = mercatorX(bounds.maxLng, z) - mercatorX(bounds.minLng, z);
    const h = mercatorY(bounds.minLat, z) - mercatorY(bounds.maxLat, z);
    if (w <= width - padding * 2 && h <= height - padding * 2) return z;
  }
  return 1;
}

/**
 * The window a set's activity should be drawn from, given its photo times.
 *
 * Widened to whole UTC days, because a set covers days and not instants. The
 * Triund hike began two hours after Dharamshala's last frame — the biggest
 * walk of that trip, excluded on a technicality by a window that ended at the
 * shutter. Anything on the first or last day of a set belongs to it.
 */
export function tripWindow(taken: string[]): { from: string; to: string } | null {
  const days = taken.filter(Boolean).map((t) => t.slice(0, 10)).sort();
  if (!days.length) return null;
  return {
    from: `${days[0]}T00:00:00.000Z`,
    to: `${days[days.length - 1]}T23:59:59.999Z`,
  };
}

/** Assumed pace when an activity has no recorded duration: 20 min/mi. */
const FALLBACK_S_PER_MILE = 20 * 60;
/**
 * Slack after the recorded end. Strava's duration can be moving time, so a
 * walk with stops lasts longer on the clock than on paper.
 */
export const WALK_END_SLACK_S = 15 * 60;

/** The clock span of one activity, start to (estimated) end plus slack. */
export function walkWindow(a: Pick<WalkActivity, 'date' | 'duration_s' | 'distance_mi'>): {
  from: string;
  to: string;
} {
  const start = Date.parse(a.date);
  const seconds =
    a.duration_s && a.duration_s > 0 ? a.duration_s : (a.distance_mi || 0) * FALLBACK_S_PER_MILE;
  return {
    from: new Date(start).toISOString(),
    to: new Date(start + (seconds + WALK_END_SLACK_S) * 1000).toISOString(),
  };
}

/** Calendar months spanned, inclusive: Mar 2022 through May 2023 is 15. */
export function monthsSpanned(dates: string[]): number {
  const stamps = dates
    .map((d) => new Date(d))
    .filter((d) => !Number.isNaN(d.getTime()))
    .map((d) => d.getTime());
  if (!stamps.length) return 0;
  const first = new Date(Math.min(...stamps));
  const last = new Date(Math.max(...stamps));
  return (
    (last.getUTCFullYear() - first.getUTCFullYear()) * 12 +
    (last.getUTCMonth() - first.getUTCMonth()) +
    1
  );
}

/** Decode a Google encoded polyline (precision 1e-5) to [lat, lng] pairs. */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const readDelta = (): number => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += readDelta();
    lng += readDelta();
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

export interface Match {
  /**
   * Strava's city label, or several. A big city is filed by neighbourhood —
   * one San Francisco trip lands under Noe Valley, Mission District and
   * Parkside — and `state` is too coarse to stand in, being all of California.
   * Goa's activity spans three towns of one small state, hence `state` too.
   */
  city?: string | string[];
  /** Strava's state label — the right key when a trip roamed a region. */
  state?: string;
  /** Sport types to include, or ALL_SPORTS. Defaults to walking. */
  sports?: string[] | typeof ALL_SPORTS;
}

/** Activities belonging to a set: right place, right sport, inside the photos' span. */
export function selectActivities(
  activities: WalkActivity[],
  { city, state, sports = DEFAULT_SPORTS }: Match,
  from: string,
  to: string
): WalkActivity[] {
  if (!city && !state) return [];
  const wanted = sports === ALL_SPORTS ? null : new Set(sports);
  const cities = city === undefined ? null : new Set(Array.isArray(city) ? city : [city]);
  return activities.filter(
    (a) =>
      (wanted === null || wanted.has(a.sport_type)) &&
      (cities ? a.city !== null && cities.has(a.city) : a.state === state) &&
      typeof a.polyline === 'string' &&
      a.polyline.length > 0 &&
      a.date >= from &&
      a.date <= to
  );
}

/** Per-sport counts and mileage, largest first. */
export function tally(activities: WalkActivity[]): SportTally[] {
  const bySport = new Map<string, SportTally>();
  for (const a of activities) {
    const t = bySport.get(a.sport_type) ?? { sport: a.sport_type, count: 0, miles: 0 };
    t.count += 1;
    t.miles += a.distance_mi || 0;
    bySport.set(a.sport_type, t);
  }
  return [...bySport.values()]
    .map((t) => ({ ...t, miles: Math.round(t.miles) }))
    .sort((a, b) => b.count - a.count || a.sport.localeCompare(b.sport));
}

export interface BuildOptions extends Match {
  /** Inclusive ISO bounds — the span of the set's photos. */
  from: string;
  to: string;
  width?: number;
  height?: number;
  padding?: number;
  tolerance?: number;
}

/**
 * Select a set's activities and project them into a Mapbox frame, or return
 * null when there isn't enough movement to be worth drawing.
 */
export function buildWalkMap(
  activities: WalkActivity[],
  {
    city,
    state,
    sports,
    from,
    to,
    width = 900,
    height = 780,
    padding = 30,
    tolerance = SIMPLIFY_TOLERANCE,
  }: BuildOptions
): WalkMap | null {
  const matched = selectActivities(activities, { city, state, sports }, from, to);
  const miles = matched.reduce((sum, a) => sum + (a.distance_mi || 0), 0);
  if (matched.length < MIN_WALKS || miles < MIN_MILES) return null;

  // Keep each route paired with its activity so the sport survives projection.
  const routed = matched
    .map((a) => ({ activity: a, points: decodePolyline(a.polyline as string) }))
    .filter((r) => r.points.length > 1);
  const bounds = boundsOf(routed.map((r) => r.points));
  if (!bounds) return null;

  const zoom = fitZoom(bounds, width, height, padding);
  const center: LatLng = [
    (bounds.minLat + bounds.maxLat) / 2,
    (bounds.minLng + bounds.maxLng) / 2,
  ];
  const originX = mercatorX(center[1], zoom) - width / 2;
  const originY = mercatorY(center[0], zoom) - height / 2;
  const project = ([lat, lng]: LatLng): Point => [
    mercatorX(lng, zoom) - originX,
    mercatorY(lat, zoom) - originY,
  ];

  const paths: RoutePath[] = routed
    .map((r) => ({
      points: simplify(r.points.map(project), tolerance),
      foot: FOOT_SPORTS.has(r.activity.sport_type),
    }))
    .filter((r) => r.points.length > 1)
    .map((r) => ({
      d: r.points.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(''),
      foot: r.foot,
    }));
  if (!paths.length) return null;

  return {
    center,
    zoom,
    width,
    height,
    paths,
    breakdown: tally(matched),
    footOnly: matched.every((a) => FOOT_SPORTS.has(a.sport_type)),
    walkOnly: matched.every((a) => a.sport_type === 'Walk'),
    activities: matched.length,
    miles: Math.round(miles),
    months: monthsSpanned(matched.map((a) => a.date)),
    walks: matched.map(walkWindow).sort((a, b) => a.from.localeCompare(b.from)),
  };
}
