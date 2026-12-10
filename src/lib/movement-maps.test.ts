import { describe, expect, it } from 'vitest';
import {
  cityBox,
  clusterPlaces,
  distanceKm,
  fallbackPlaceName,
  findAnchors,
  focusBounds,
  geoRoute,
  placeName,
  tilePath,
  trimRoute,
  zoneFor,
} from './movement-maps';
import type { LatLng } from './walk-map';

// ~111 m per 0.001° of latitude.
const north = (from: LatLng, steps: number, step = 0.001): LatLng[] =>
  Array.from({ length: steps }, (_, i) => [from[0] + i * step, from[1]]);

describe('distanceKm', () => {
  it('measures a degree of latitude', () => {
    expect(distanceKm([12, 77], [13, 77])).toBeCloseTo(111.2, 0);
    expect(distanceKm([12, 77], [12, 77])).toBe(0);
  });
});

describe('findAnchors', () => {
  const home: LatLng = [12.97, 77.59];
  const jitter = (i: number): LatLng => [home[0] + i * 0.0001, home[1] - i * 0.0001];

  it('finds a place many routes start from', () => {
    const endpoints = [...Array.from({ length: 8 }, (_, i) => jitter(i)), [28.6, 77.2] as LatLng];
    const anchors = findAnchors(endpoints);
    expect(anchors).toHaveLength(1);
    expect(distanceKm(anchors[0], home)).toBeLessThan(0.1);
  });

  it('ignores a place visited only a few times', () => {
    expect(findAnchors(Array.from({ length: 5 }, (_, i) => jitter(i)))).toEqual([]);
  });

  it('finds each habitual place once', () => {
    const office: LatLng = [12.93, 77.62];
    const endpoints = [
      ...Array.from({ length: 10 }, (_, i) => jitter(i)),
      ...Array.from({ length: 7 }, (_, i): LatLng => [office[0] + i * 0.0001, office[1]]),
    ];
    expect(findAnchors(endpoints)).toHaveLength(2);
  });
});

describe('zoneFor', () => {
  const anchor: LatLng = [12.97, 77.59];

  it('moves the centre off the anchor but keeps the anchor inside', () => {
    const zone = zoneFor(anchor, 'salt');
    const shift = distanceKm(zone.center, anchor);
    expect(shift).toBeGreaterThan(0);
    expect(shift).toBeLessThanOrEqual(0.3 + 1e-6);
    expect(shift).toBeLessThan(zone.radiusKm);
  });

  it('is stable for a salt and different across salts', () => {
    expect(zoneFor(anchor, 'salt')).toEqual(zoneFor(anchor, 'salt'));
    expect(zoneFor(anchor, 'salt').center).not.toEqual(zoneFor(anchor, 'other').center);
  });
});

describe('trimRoute', () => {
  const zone = { center: [12.97, 77.59] as LatLng, radiusKm: 0.5 };

  it('drops the stretch inside a zone at the start', () => {
    const route = north(zone.center, 12); // 0 .. ~1.2 km north
    const [segment, ...rest] = trimRoute(route, [zone]);
    expect(rest).toEqual([]);
    expect(segment.length).toBeLessThan(route.length);
    for (const p of segment) expect(distanceKm(zone.center, p)).toBeGreaterThan(0.5);
  });

  it('splits a route that passes through a zone', () => {
    const route = north([zone.center[0] - 0.01, zone.center[1]], 21);
    const segments = trimRoute(route, [zone]);
    expect(segments).toHaveLength(2);
  });

  it('returns nothing for a route wholly inside', () => {
    expect(trimRoute(north(zone.center, 3), [zone])).toEqual([]);
  });

  it('leaves a route alone with no zones', () => {
    const route = north(zone.center, 4);
    expect(trimRoute(route, [])).toEqual([route]);
  });
});

describe('clusterPlaces', () => {
  const names = (clusters: { n: string }[][]) => clusters.map((c) => c.map((i) => i.n));
  const berkeley: LatLng = [37.87, -122.27];
  const sf: LatLng = [37.79, -122.41];

  it('keeps cities across the bay apart', () => {
    const items = [
      { at: berkeley, label: 'Berkeley', n: 'berkeley' },
      { at: sf, label: 'San Francisco', n: 'sf' },
    ];
    expect(names(clusterPlaces(items))).toEqual([['berkeley'], ['sf']]);
  });

  it('joins walks Strava files under the same city, however far apart', () => {
    const items = [
      { at: [12.84, 77.66] as LatLng, label: 'Bengaluru', n: 'south' },
      { at: [13.1, 77.59] as LatLng, label: 'Bengaluru', n: 'north' },
    ];
    expect(names(clusterPlaces(items))).toEqual([['south', 'north']]);
  });

  it('joins nearby walks with different labels, through chains', () => {
    const items = [
      { at: [37.87, -122.27] as LatLng, label: 'Berkeley', n: 'a' },
      { at: [37.89, -122.3] as LatLng, label: 'Albany', n: 'b' },
      { at: [37.92, -122.33] as LatLng, label: null, n: 'c' },
      { at: [32.22, 76.32] as LatLng, label: null, n: 'far' },
    ];
    expect(names(clusterPlaces(items))).toEqual([['a', 'b', 'c'], ['far']]);
  });

  it('keeps every unlabelled walk that is far from the rest on its own', () => {
    const items = [
      { at: berkeley, label: null, n: 'x' },
      { at: [40.71, -74.0] as LatLng, label: null, n: 'y' },
    ];
    expect(names(clusterPlaces(items))).toEqual([['x'], ['y']]);
  });
});

describe('placeName', () => {
  it('uses the dominant city', () => {
    expect(
      placeName([
        { city: 'Bengaluru', state: 'Karnataka' },
        { city: 'Bengaluru', state: 'Karnataka' },
        { city: 'Yelahanka', state: 'Karnataka' },
      ])
    ).toBe('Bengaluru');
  });

  it('falls back to the state when the city labels are scattered', () => {
    expect(
      placeName([
        { city: 'Palavakkam', state: 'Tamil Nadu' },
        { city: 'Kotivakkam', state: 'Tamil Nadu' },
        { city: 'Chetput', state: 'Tamil Nadu' },
      ])
    ).toBe('Tamil Nadu');
  });

  it('survives missing labels', () => {
    expect(placeName([{ city: null, state: null }])).toBe('Elsewhere');
  });
});

describe('focusBounds', () => {
  it('keeps the middle of the points and drops the tails', () => {
    const points: LatLng[] = Array.from({ length: 101 }, (_, i) => [i, 200 - i]);
    expect(focusBounds(points, 0.8)).toEqual({ minLat: 10, maxLat: 90, minLng: 110, maxLng: 190 });
    expect(focusBounds(points, 1)).toEqual({ minLat: 0, maxLat: 100, minLng: 100, maxLng: 200 });
    expect(focusBounds([])).toBeNull();
  });
});

describe('cityBox', () => {
  it('opens on the concentrated routes, not the outlier', () => {
    const walks = Array.from({ length: 20 }, (_, i) => [north([12.97 + i * 0.0002, 77.59], 10)]);
    const far = [north([13.6, 77.59], 10)];
    const [w, s, e, n] = cityBox([...walks, far])!;
    expect(n).toBeLessThan(13.1);
    expect(s).toBeGreaterThanOrEqual(12.97);
    expect(w).toBe(77.59);
    expect(e).toBe(77.59);
  });

  it('returns null with no routes', () => {
    expect(cityBox([])).toBeNull();
  });
});

describe('geoRoute', () => {
  it('emits [lng, lat] segments with a bounding box', () => {
    const route = geoRoute([
      [
        [12.97, 77.59],
        [12.975, 77.6],
      ],
    ])!;
    expect(route.c).toEqual([
      [
        [77.59, 12.97],
        [77.6, 12.975],
      ],
    ]);
    expect(route.b).toEqual([77.59, 12.97, 77.6, 12.975]);
  });

  it('drops the points of a straight line and rounds to five places', () => {
    const route = geoRoute([north([12.971234567, 77.59], 10)])!;
    expect(route.c[0]).toHaveLength(2);
    expect(route.c[0][0]).toEqual([77.59, 12.97123]);
  });

  it('returns null when nothing is left', () => {
    expect(geoRoute([])).toBeNull();
  });
});

describe('tilePath', () => {
  it('fits a route to the tile, north up', () => {
    // Straight north: a vertical line down the middle, top to bottom reversed.
    expect(tilePath([north([12.97, 77.59], 2)], 120, 10)).toBe('M60.0 110.0L60.0 10.0');
  });

  it('draws separate segments as separate subpaths', () => {
    const d = tilePath([north([12.97, 77.59], 3), north([12.98, 77.6], 3)])!;
    expect(d.match(/M/g)).toHaveLength(2);
  });

  it('returns null when the route is gone', () => {
    expect(tilePath([])).toBeNull();
  });
});

describe('fallbackPlaceName', () => {
  it('names a cluster by its two commonest cities', () => {
    const labels = [{ city: 'Palo Alto' }, { city: 'Los Gatos' }, { city: null }];
    expect(fallbackPlaceName(labels, 'California')).toBe('Los Gatos & Palo Alto');
  });
  it('keeps the taken name when no route has a city', () => {
    expect(fallbackPlaceName([{ city: null }], 'California')).toBe('California');
  });
});

describe('cityBox at full share', () => {
  it('includes an extreme that falls between sampled points', () => {
    // 100 points on a line, with one excursion north at index 50.
    const route: [number, number][] = Array.from({ length: 100 }, (_, i) => [i === 50 ? 5 : 0, i / 100]);
    expect(cityBox([[route]], 1)).toEqual([0, 0, 0.99, 5]);
  });
});
