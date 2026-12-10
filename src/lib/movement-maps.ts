/**
 * Geometry for the movement page's map: hiding the ground near the places
 * routes habitually start from, grouping a year's routes into cities, and
 * preparing each route for the browser's map and for its gallery tile.
 *
 * Used by scripts/build-movement-maps.mjs, which runs by hand. Nothing here
 * runs in the site build — the page reads only the committed, already-trimmed
 * output — so the zone centres never leave the machine that generated them.
 */
import { createHmac } from 'node:crypto';
import {
  boundsOf,
  simplify,
  type Bounds,
  type LatLng,
  type Point,
} from './walk-map.ts';

const EARTH_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/**
 * The places routes habitually begin or end: repeatedly take the point with
 * the most other endpoints within `radiusKm`, record it, and remove its
 * neighbours, until no point has `min` of them. A home, an office, a gym door.
 * A city visited once never qualifies, so travel is left alone.
 */
export function findAnchors(endpoints: LatLng[], radiusKm = 0.3, min = 6): LatLng[] {
  let pool = endpoints.slice();
  const anchors: LatLng[] = [];
  while (pool.length >= min) {
    let best = -1;
    let bestCount = 0;
    for (let i = 0; i < pool.length; i++) {
      let count = 0;
      for (const p of pool) if (distanceKm(pool[i], p) <= radiusKm) count++;
      if (count > bestCount) {
        bestCount = count;
        best = i;
      }
    }
    if (bestCount < min) break;
    const seed = pool[best];
    const near = pool.filter((p) => distanceKm(seed, p) <= radiusKm);
    anchors.push([
      near.reduce((s, p) => s + p[0], 0) / near.length,
      near.reduce((s, p) => s + p[1], 0) / near.length,
    ]);
    // Clear a wider ring so one doorstep doesn't yield several anchors.
    pool = pool.filter((p) => distanceKm(seed, p) > radiusKm * 2);
  }
  return anchors;
}

export interface Zone {
  center: LatLng;
  radiusKm: number;
}

/**
 * A hidden zone around an anchor. Routes leaving in every direction trace the
 * zone's edge, so its centre is recoverable from the published lines — which
 * is why the centre is not the anchor. It is pushed up to `maxShiftKm` away in
 * a direction keyed by `salt`, a secret that is never committed: without it the
 * shift cannot be undone, and the anchor is only known to lie somewhere inside.
 */
export function zoneFor(anchor: LatLng, salt: string, radiusKm = 0.6, maxShiftKm = 0.3): Zone {
  const digest = createHmac('sha256', salt)
    .update(`${anchor[0].toFixed(4)},${anchor[1].toFixed(4)}`)
    .digest();
  const bearing = (digest.readUInt16BE(0) / 65536) * 2 * Math.PI;
  // sqrt keeps the shifted centre uniform over the disc rather than bunched in.
  const shift = Math.sqrt(digest.readUInt16BE(2) / 65536) * maxShiftKm;
  const dLat = (shift * Math.cos(bearing)) / 110.574;
  const dLng = (shift * Math.sin(bearing)) / (111.32 * Math.cos(rad(anchor[0])));
  return { center: [anchor[0] + dLat, anchor[1] + dLng], radiusKm };
}

/**
 * The parts of a route outside every zone, as separate segments. A route that
 * leaves a zone and returns to it becomes one segment; one that passes through
 * a zone mid-way becomes two. Pieces of a single point are dropped.
 */
export function trimRoute(points: LatLng[], zones: Zone[]): LatLng[][] {
  if (zones.length === 0) return points.length > 1 ? [points] : [];
  const segments: LatLng[][] = [];
  let current: LatLng[] = [];
  for (const p of points) {
    const hidden = zones.some((z) => distanceKm(z.center, p) <= z.radiusKm);
    if (hidden) {
      if (current.length > 1) segments.push(current);
      current = [];
    } else {
      current.push(p);
    }
  }
  if (current.length > 1) segments.push(current);
  return segments;
}

export interface Located {
  at: LatLng;
}

export interface Placed extends Located {
  /** The city Strava files the activity under, when it has one. */
  label: string | null;
}

/**
 * Group items into places: two items share a place when Strava files them
 * under the same city, or when they start within `km` of each other, and
 * that runs on through chains (single linkage). The label keeps a sprawling
 * city such as Bengaluru together however far apart its walks are; the
 * distance gathers a city Strava files under its neighbourhoods (Chinatown,
 * Mission District, Noe Valley) without reaching across the bay from
 * Berkeley to San Francisco, as a 30 km radius did.
 */
export function clusterPlaces<T extends Placed>(items: T[], km = 8): T[][] {
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const join = (a: number, b: number) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  const byLabel = new Map<string, number>();
  items.forEach((item, i) => {
    if (!item.label) return;
    const first = byLabel.get(item.label);
    if (first === undefined) byLabel.set(item.label, i);
    else join(first, i);
  });
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++)
      if (find(i) !== find(j) && distanceKm(items[i].at, items[j].at) <= km) join(i, j);
  const groups = new Map<number, T[]>();
  items.forEach((item, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), item]);
  });
  return [...groups.values()];
}

/**
 * A cluster's name: the city most of its routes are filed under, or the state
 * when no single city accounts for 60% of them.
 */
export function placeName(labels: { city: string | null; state: string | null }[]): string {
  const count = (values: (string | null)[]) => {
    const tally = new Map<string, number>();
    for (const v of values) if (v) tally.set(v, (tally.get(v) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  const [topCity] = count(labels.map((l) => l.city));
  if (topCity && topCity[1] >= labels.length * 0.6) return topCity[0];
  const [topState] = count(labels.map((l) => l.state));
  return topState?.[0] ?? topCity?.[0] ?? 'Elsewhere';
}

/**
 * A name for a cluster whose `placeName` is already taken by another cluster
 * in the same year — two parts of one state, each named for the state. Its two
 * commonest cities instead: "Los Gatos & Palo Alto".
 */
export function fallbackPlaceName(labels: { city: string | null }[], taken: string): string {
  const tally = new Map<string, number>();
  for (const { city } of labels) if (city) tally.set(city, (tally.get(city) ?? 0) + 1);
  const top = [...tally.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 2)
    .map(([name]) => name);
  return top.length ? top.join(' & ') : taken;
}

/**
 * The box holding the central `share` of a set of points on each axis — where
 * the routes are concentrated, with the stragglers left outside. One long ride
 * out of town would otherwise set the view and shrink a year of walks in the
 * neighbourhood to a smudge.
 */
export function focusBounds(points: LatLng[], share = 0.7): Bounds | null {
  if (points.length === 0) return null;
  const tail = (1 - Math.min(1, Math.max(0, share))) / 2;
  const span = (values: number[]): [number, number] => {
    const sorted = values.slice().sort((a, b) => a - b);
    const last = sorted.length - 1;
    return [sorted[Math.round(last * tail)], sorted[Math.round(last * (1 - tail))]];
  };
  const [minLat, maxLat] = span(points.map((p) => p[0]));
  const [minLng, maxLng] = span(points.map((p) => p[1]));
  return { minLat, maxLat, minLng, maxLng };
}

export type LngLatBox = [west: number, south: number, east: number, north: number];

/**
 * The [west, south, east, north] box holding the central `share` of a city's
 * routes — 1 for all of them, which is what the map opens on; less to leave
 * the stragglers out. Every route gets the same number of votes, or a few long
 * rides would outweigh a year of walks.
 */
export function cityBox(routes: LatLng[][][], share = 0.7): LngLatBox | null {
  const VOTES = 24;
  const sample = routes.flatMap((segments) => {
    const pts = segments.flat();
    // "All of them" means every point: a sample would clip the extremes.
    if (share >= 1 || pts.length <= VOTES) return pts;
    return Array.from({ length: VOTES }, (_, i) => pts[Math.round((i * (pts.length - 1)) / (VOTES - 1))]);
  });
  const b = focusBounds(sample, share);
  return b ? [b.minLng, b.minLat, b.maxLng, b.maxLat] : null;
}

export interface GeoRoute {
  /** Line segments as [lng, lat] pairs, GeoJSON order, 5 decimal places. */
  c: [number, number][][];
  /** The route's own box — what the map zooms to when it is picked. */
  b: LngLatBox;
}

/**
 * A trimmed route as the browser's map wants it: simplified to `tolerance`
 * degrees (the default is about five metres), rounded to a metre, with its
 * bounding box. Null when nothing is left to draw.
 */
export function geoRoute(segments: LatLng[][], tolerance = 0.00005): GeoRoute | null {
  const round5 = (v: number) => Math.round(v * 1e5) / 1e5;
  const c = segments
    .map((s) => simplify(s.map(([lat, lng]): Point => [lng, lat]), tolerance))
    .filter((s) => s.length > 1)
    .map((s) => s.map(([lng, lat]): [number, number] => [round5(lng), round5(lat)]));
  if (!c.length) return null;
  const lngs = c.flat().map((p) => p[0]);
  const lats = c.flat().map((p) => p[1]);
  return { c, b: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)] };
}

/**
 * A route's trimmed segments fitted to a size×size tile, aspect preserved and
 * centred — the gallery silhouette. Equirectangular with a cos(latitude)
 * x-scale, which is exact enough at the size of a walk. Null when nothing of
 * the route is left to draw.
 */
export function tilePath(segments: LatLng[][], size = 120, padding = 10, maxPoints = 90): string | null {
  const total = segments.reduce((n, s) => n + s.length, 0);
  if (total < 2) return null;
  const stride = Math.max(1, Math.ceil(total / maxPoints));
  const thinned = segments
    .map((s) => s.filter((_, i) => i % stride === 0 || i === s.length - 1))
    .filter((s) => s.length > 1);
  const bounds = boundsOf(thinned);
  if (!bounds) return null;
  const xScale = Math.cos(rad((bounds.minLat + bounds.maxLat) / 2));
  const w = (bounds.maxLng - bounds.minLng) * xScale;
  const h = bounds.maxLat - bounds.minLat;
  if (w === 0 && h === 0) return null;
  const scale = (size - padding * 2) / Math.max(w, h);
  const offX = (size - w * scale) / 2;
  const offY = (size - h * scale) / 2;
  return thinned
    .map((s) =>
      s
        .map(([lat, lng], i) => {
          const x = offX + (lng - bounds.minLng) * xScale * scale;
          const y = offY + (bounds.maxLat - lat) * scale;
          return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join('')
    )
    .join('');
}
