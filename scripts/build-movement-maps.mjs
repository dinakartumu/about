#!/usr/bin/env node
/**
 * Generate the movement page's map data, one pair of files per year.
 *
 * For each year: take every GPS activity, cut away the ground near the places
 * routes habitually start from in the cities lived in now (Bengaluru, Hyderabad,
 * Chennai, Ongole), group what is left into cities, and write
 *
 *   src/data/movement-maps/<year>.json   cities and gallery silhouettes, read
 *                                        by the page at build time
 *   public/movement/<year>.json          the trimmed routes, fetched by the
 *                                        browser's map when it comes into view
 *
 *     npm run build-movement-maps -- [--dry-run] [year ...]
 *
 * This runs by hand, like build-walk-maps, and its output is committed. It
 * needs no Mapbox token and uploads nothing: the basemap is drawn in the
 * browser from OpenFreeMap tiles.
 *
 * Privacy. The committed output is the only route geometry the movement page
 * draws, and it is already trimmed: both the map lines and the gallery
 * silhouettes come from here, so one cannot be used to fill in the other. The
 * hidden zones are computed in memory from every year of history and shifted
 * by MOVEMENT_PRIVACY_SALT; neither the zones nor the salt is ever written to
 * the repository. Keep the salt: a different one moves every zone, and the old
 * and new outputs together would narrow down what they hide.
 *
 * Closed years come from rewind-cache/; the current year is fetched live.
 * Re-run after new activities — a route this script has not seen is counted
 * on the page without a drawing.
 */
import { parseArgs } from 'node:util';
import { randomBytes } from 'node:crypto';
import { readdir, readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { decodePolyline } from '../src/lib/walk-map.ts';
import {
  distanceKm,
  cityBox,
  clusterPlaces,
  fallbackPlaceName,
  findAnchors,
  geoRoute,
  placeName,
  tilePath,
  trimRoute,
  zoneFor,
} from '../src/lib/movement-maps.ts';

const OUT_DIR = 'src/data/movement-maps';
const CACHE_DIR = 'rewind-cache';
const REWIND_BASE = 'https://rewind.dinakartumu.com';
const GEO_DIR = 'public/movement';

/**
 * The page lists every city of the year beside one map, so the bar is low:
 * any city with a mile left to draw after trimming is listed.
 */
const MIN_ROUTES = 1;
const MIN_MILES = 1;
const MAX_MAPS = 12;
// Walks that start this close share a place. 6 km keeps Berkeley and San
// Francisco apart, and Mill Valley apart from a Sausalito walk Strava files
// under Chinatown.
const PLACE_REACH_KM = 6;

// Strava files many walks under a neighbourhood, suburb or village rather than
// the place anyone would name. Treat these as that place, both for grouping and
// for the name a group gets.
const CITY_ALIASES = {
  // San Francisco neighbourhoods
  Chinatown: 'San Francisco',
  'Mission District': 'San Francisco',
  'Noe Valley': 'San Francisco',
  Parkside: 'San Francisco',
  // New York neighbourhoods
  "Hell's Kitchen": 'New York',
  'East Village': 'New York',
  'Financial District': 'New York',
  // San Diego neighbourhoods
  'Mira Mesa': 'San Diego',
  'La Jolla': 'San Diego',
  // Sonoma, filed under a village outside it
  'Agua Caliente': 'Sonoma',
  // New Orleans, across the river
  Harvey: 'New Orleans',
  // Chennai neighbourhoods
  Kotivakkam: 'Chennai',
  Palavakkam: 'Chennai',
  Chetput: 'Chennai',
  // Bengaluru neighbourhoods
  'Electronic City Phase I': 'Bengaluru',
  Yelahanka: 'Bengaluru',
  // Hyderabad neighbourhoods
  Kukatpally: 'Hyderabad',
  Serilingampalle: 'Hyderabad',
  // Delhi
  'Saiyad-ul-ajaib': 'Delhi',
  // Chandigarh, filed under a village on its edge
  Balaungi: 'Chandigarh',
  'North Guwāhāti': 'Guwahati',
  // Goa's towns, one trip
  Mapusa: 'Goa',
  Calangute: 'Goa',
  Panjim: 'Goa',
  // Trips filed under the nearest village
  Kamalāpuram: 'Hampi',
  Kalpatta: 'Wayanad',
  Madikeri: 'Coorg',
  Virajpet: 'Coorg',
  Kunnummal: 'Kozhikode',
  // The photoset's spelling
  Dharamsala: 'Dharamshala',
};

// Walks Strava gave no city at all, named by where they start.
const UNLABELLED_PLACES = [
  { name: 'Yosemite', at: [37.75, -119.59], km: 25 },
  { name: 'Mammoth Lakes', at: [37.63, -119.0], km: 25 },
];

/** The place a walk belongs to, as people would name it; null when unknown. */
const cityOfActivity = (a, start) => {
  if (a.city) return CITY_ALIASES[a.city] ?? a.city;
  const spot = start && UNLABELLED_PLACES.find((p) => distanceKm(p.at, start) <= p.km);
  return spot?.name ?? null;
};
/** Grouping key: the place plus its state, so Newark NJ never joins Newark CA. */
const placeKey = (a, start) => {
  const city = cityOfActivity(a, start);
  return city ? `${city}|${a.state ?? ''}` : null;
};

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'dry-run': { type: 'boolean', default: false },
  },
});

// --- the salt ----------------------------------------------------------------
let salt = process.env.MOVEMENT_PRIVACY_SALT;
if (!salt) {
  if (opts['dry-run']) {
    salt = 'dry-run';
    console.log('No MOVEMENT_PRIVACY_SALT yet — a real run will create one in .env.');
  } else {
    salt = randomBytes(24).toString('hex');
    await appendFile('.env', `\n# Shifts the hidden zones on the movement maps. Keep it; never commit it.\nMOVEMENT_PRIVACY_SALT=${salt}\n`);
    console.log('Created MOVEMENT_PRIVACY_SALT in .env.');
  }
}

// --- every activity: closed years from the cache, this year live -----------------
const activities = new Map();
if (existsSync(CACHE_DIR)) {
  for (const file of (await readdir(CACHE_DIR)).filter((f) => f.endsWith('.json'))) {
    const shard = JSON.parse(await readFile(path.join(CACHE_DIR, file), 'utf8'));
    for (const [key, body] of Object.entries(shard)) {
      if (!key.startsWith('/v1/running/activities')) continue;
      for (const a of body?.data ?? []) activities.set(String(a.strava_id ?? a.id), a);
    }
  }
}
const currentYear = new Date().getUTCFullYear();
const apiKey = process.env.REWIND_API_KEY;
if (apiKey) {
  const q = `from=${encodeURIComponent(`${currentYear}-01-01T00:00:00.000Z`)}&to=${encodeURIComponent(`${currentYear}-12-31T23:59:59.999Z`)}`;
  for (let page = 1; page <= 30; page++) {
    const res = await fetch(`${REWIND_BASE}/v1/running/activities?${q}&limit=100&page=${page}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      console.error(`Rewind API ${res.status} fetching ${currentYear} activities`);
      process.exit(1);
    }
    const batch = (await res.json()).data ?? [];
    for (const a of batch) activities.set(String(a.strava_id ?? a.id), a);
    if (batch.length < 100) break;
  }
} else {
  console.log(`No REWIND_API_KEY — ${currentYear} is limited to what the cache holds.`);
}

const routed = [...activities.entries()]
  .filter(([, a]) => typeof a.polyline === 'string' && a.polyline.length > 0)
  .map(([id, a]) => ({ id, activity: a, points: decodePolyline(a.polyline) }))
  .filter((r) => r.points.length > 1)
  .sort((a, b) => a.activity.date.localeCompare(b.activity.date));
console.log(`${activities.size} activities, ${routed.length} with a route`);

// --- hidden zones, from all of history -----------------------------------------
const endpoints = routed.flatMap((r) => [r.points[0], r.points[r.points.length - 1]]);
// Ten endpoints is five out-and-back trips from one spot: a habit, not a visit.
// Only the cities lived in now get hidden zones; every other route, the US
// years included, is drawn in full. A zone is kept when its anchor falls in one
// of these areas, and it trims any route that passes through it, whatever city
// Strava filed the route under.
const PRIVATE_AREAS = [
  { name: 'Bengaluru', at: [12.97, 77.59], km: 45 },
  { name: 'Hyderabad', at: [17.39, 78.49], km: 40 },
  { name: 'Chennai', at: [13.05, 80.22], km: 40 },
  { name: 'Ongole', at: [15.5, 80.05], km: 30 },
];
const isPrivate = (at) => PRIVATE_AREAS.some((area) => distanceKm(area.at, at) <= area.km);
const zones = findAnchors(endpoints, 0.3, 10)
  .filter(isPrivate)
  .map((anchor) => zoneFor(anchor, salt));
console.log(`${zones.length} habitual start/end places hidden`);

for (const r of routed) r.segments = trimRoute(r.points, zones);

// --- per year --------------------------------------------------------------------
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const allYears = [...new Set(routed.map((r) => Number(r.activity.date.slice(0, 4))))].sort();
const wanted = positionals.length ? new Set(positionals.map(Number)) : null;

for (const year of allYears) {
  if (wanted && !wanted.has(year)) continue;
  const ofYear = routed.filter((r) => Number(r.activity.date.slice(0, 4)) === year);

  // Gallery silhouettes: null marks a route with nothing left outside a zone.
  const tiles = {};
  for (const r of ofYear) tiles[r.id] = tilePath(r.segments);

  const visible = ofYear.filter((r) => r.segments.length > 0);
  const clusters = clusterPlaces(visible.map((r) => ({ at: r.segments[0][0], label: placeKey(r.activity, r.points[0]), route: r })), PLACE_REACH_KM)
    .map((members) => {
      const routes = members.map((m) => m.route);
      return {
        routes,
        miles: routes.reduce((sum, r) => sum + (r.activity.distance_mi || 0), 0),
        title: placeName(routes.map((r) => ({ city: cityOfActivity(r.activity, r.points[0]), state: r.activity.state ?? null }))),
      };
    })
    .filter((c) => c.routes.length >= MIN_ROUTES && c.miles >= MIN_MILES)
    .sort((a, b) => b.routes.length - a.routes.length || b.miles - a.miles)
    .slice(0, MAX_MAPS);

  const cities = [];
  const cityOf = new Map();
  const usedSlugs = new Set();
  const usedTitles = new Set();
  for (const cluster of clusters) {
    // The view a city opens on, and returns to on Reset: all of its routes.
    const extent = cityBox(cluster.routes.map((r) => r.segments), 1);
    if (!extent) continue;
    // Two clusters can earn the same name (two corners of one state); the
    // later, smaller one is named for its cities instead.
    let title = cluster.title;
    if (usedTitles.has(title)) {
      title = fallbackPlaceName(cluster.routes.map((r) => ({ city: cityOfActivity(r.activity, r.points[0]) })), title);
    }
    usedTitles.add(title);
    const base = slugify(title) || 'elsewhere';
    let slug = base;
    for (let n = 2; usedSlugs.has(slug); n++) slug = `${base}-${n}`;
    usedSlugs.add(slug);
    for (const r of cluster.routes) cityOf.set(r.id, slug);
    cities.push({
      slug,
      title,
      extent: extent.map((v) => Math.round(v * 1e4) / 1e4),
      activities: cluster.routes.length,
      miles: Math.round(cluster.miles),
    });
    console.log(`${year} ${cluster.title}: ${cluster.routes.length} routes, ${Math.round(cluster.miles)} mi`);
  }

  // Every visible route goes on the map, listed city or not.
  const geo = visible
    .map((r) => ({ id: r.id, city: cityOf.get(r.id) ?? null, ...geoRoute(r.segments) }))
    .filter((r) => r.c);

  const hiddenCount = Object.values(tiles).filter((t) => t === null).length;
  const geoJson = JSON.stringify({ year, routes: geo }) + '\n';
  console.log(
    `${year}: ${ofYear.length} routes, ${hiddenCount} wholly hidden, ${cities.length} cities, ` +
      `${(geoJson.length / 1024).toFixed(0)} KB of map data`
  );

  if (!opts['dry-run']) {
    await mkdir(OUT_DIR, { recursive: true });
    await mkdir(GEO_DIR, { recursive: true });
    await writeFile(path.join(OUT_DIR, `${year}.json`), JSON.stringify({ year, cities, tiles }) + '\n');
    await writeFile(path.join(GEO_DIR, `${year}.json`), geoJson);
  }
}
