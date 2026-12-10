import { describe, expect, it } from 'vitest';
import {
  annularSector,
  cityChapters,
  hashHue,
  inArchive,
  recordMonths,
  mergeTopLists,
  placeSlug,
  spineWidths,
  stampTilt,
  tuneColor,
} from './archive';

describe('colour', () => {
  it('hashes a string to a stable hue', () => {
    expect(hashHue('A.R. Rahman')).toBe(hashHue('A.R. Rahman'));
    expect(hashHue('A.R. Rahman')).toBeGreaterThanOrEqual(0);
    expect(hashHue('A.R. Rahman')).toBeLessThan(360);
    expect(hashHue('a')).not.toBe(hashHue('b'));
  });

  it('lifts a dark artwork colour into the readable band', () => {
    expect(tuneColor('#3a0a0a', 'x')).toBe('hsl(0 70% 42%)');
  });

  it('gives a grey, black or white artwork a hue from its seed, not red', () => {
    const expected = `hsl(${hashHue('Kaithi')} 45% 52%)`;
    for (const grey of ['#000000', '#020101', '#1a1a1a', '#808080', '#fdfdfd']) {
      expect(tuneColor(grey, 'Kaithi')).toBe(expected);
    }
    expect(tuneColor('#1a1a1a', 'Kaithi')).not.toBe(tuneColor('#1a1a1a', 'Vikram'));
  });

  it('leaves a mid colour roughly alone', () => {
    expect(tuneColor('#7bafa8', 'x')).toBe('hsl(172 30% 58%)');
  });

  it('falls back to a hashed hue without a usable colour', () => {
    const expected = `hsl(${hashHue('Theekuchi')} 45% 52%)`;
    expect(tuneColor(null, 'Theekuchi')).toBe(expected);
    expect(tuneColor('teal', 'Theekuchi')).toBe(expected);
  });
});

describe('listening record', () => {
  it('draws a ring segment between two radii', () => {
    expect(annularSector(100, 100, 50, 100, 0, 90)).toBe(
      'M100,0 A100,100 0 0 1 200,100 L150,100 A50,50 0 0 0 100,50 Z'
    );
  });

  const opts = { size: 200, inner: 20, outer: 100, gapDeg: 0 };

  it('bands a month by artist and adds the remainder', () => {
    const [jan, feb] = recordMonths(
      [
        {
          total: 100,
          slices: [
            { name: 'A', value: 50, color: 'red' },
            { name: 'B', value: 25, color: 'blue' },
          ],
        },
        { total: 50, slices: [{ name: 'A', value: 50, color: 'red' }] },
      ],
      opts
    );
    expect(jan.segments.map((s) => [s.name, s.value, s.color])).toEqual([
      ['A', 50, 'red'],
      ['B', 25, 'blue'],
      ['Everything else', 25, null],
    ]);
    // The busiest month reaches the rim: 20 → 60 → 80 → 100.
    expect(jan.segments[0].d).toBe(annularSector(100, 100, 20, 60, 0, 30));
    expect(jan.segments[2].d).toBe(annularSector(100, 100, 80, 100, 0, 30));
    // Half the plays, half the length; fully named, so no remainder.
    expect(feb.segments).toHaveLength(1);
    expect(feb.segments[0].d).toBe(annularSector(100, 100, 20, 60, 30, 60));
  });

  it('never lets named artists exceed the month total', () => {
    const [m] = recordMonths(
      [{ total: 10, slices: [{ name: 'A', value: 8, color: 'red' }, { name: 'B', value: 8, color: 'blue' }] }],
      opts
    );
    expect(m.segments.map((s) => s.value)).toEqual([8, 2]);
  });

  it('keeps a hit area for a silent month', () => {
    const [m] = recordMonths([{ total: 0, slices: [] }], opts);
    expect(m.segments).toEqual([]);
    expect(m.hit).toBe(annularSector(100, 100, 20, 100, 0, 30));
  });

  it('sizes spines by plays within bounds', () => {
    expect(spineWidths([100, 50, 0], 20, 60)).toEqual([60, 40, 20]);
    expect(spineWidths([0, 0], 20, 60)).toEqual([20, 20]);
  });
});

describe('places', () => {
  it('merges alias spellings and files venues under their city', () => {
    const chapters = cityChapters(
      [
        { name: 'Bangalore', count: 418 },
        { name: 'Chennai', count: 60 },
        { name: 'Bengaluru', count: 49 },
      ],
      [
        { name: 'Gym', city: 'Bangalore', count: 64, icon: null },
        { name: 'Cafe', city: 'Bengaluru', count: 9, icon: null },
        { name: 'Nowhere', city: null, count: 3, icon: null },
        { name: 'Elsewhere', city: 'Goa', count: 2, icon: null },
      ]
    );
    expect(chapters.map((c) => [c.name, c.count])).toEqual([
      ['Bengaluru', 467],
      ['Chennai', 60],
    ]);
    expect(chapters[0].venues.map((v) => v.name)).toEqual(['Gym', 'Cafe']);
    expect(chapters[1].venues).toEqual([]);
  });

  it('tilts a stamp the same way every build', () => {
    expect(stampTilt('Varanasi')).toBe(stampTilt('Varanasi'));
    expect(Math.abs(stampTilt('Varanasi'))).toBeLessThanOrEqual(7);
  });
});

describe('mergeTopLists', () => {
  const key = (c: { name: string }) => c.name;

  it('sums the months and reaches entries the year list left out', () => {
    const year = [{ name: 'Bengaluru', count: 40 }];
    const months = [
      [{ name: 'Bengaluru', count: 10 }, { name: 'Goa', count: 3 }],
      [{ name: 'Goa', count: 2 }],
    ];
    expect(mergeTopLists(year, months, key)).toEqual([
      { name: 'Bengaluru', count: 40 },
      { name: 'Goa', count: 5 },
    ]);
  });

  it('takes the month sum when it is larger than the year figure', () => {
    const merged = mergeTopLists([{ name: 'Goa', count: 2 }], [[{ name: 'Goa', count: 3 }], [{ name: 'Goa', count: 4 }]], key);
    expect(merged).toEqual([{ name: 'Goa', count: 7 }]);
  });

  it('folds aliases together before counting', () => {
    const fold = (c: { name: string; count: number }) => ({ ...c, name: c.name === 'Bangalore' ? 'Bengaluru' : c.name });
    const merged = mergeTopLists(
      [{ name: 'Bangalore', count: 5 }, { name: 'Bengaluru', count: 6 }],
      [[{ name: 'Bangalore', count: 1 }]],
      key,
      fold
    );
    expect(merged).toEqual([{ name: 'Bengaluru', count: 11 }]);
  });
});

describe('placeSlug', () => {
  it('strips accents and punctuation', () => {
    expect(placeSlug('São Paulo', 'city-1')).toBe('sao-paulo');
    expect(placeSlug("St. John's", 'city-1')).toBe('st-john-s');
  });
  it('falls back when nothing Latin is left', () => {
    expect(placeSlug('バンガロール', 'city-3')).toBe('city-3');
  });
});

describe('inArchive', () => {
  it('covers the log index and its four sections only', () => {
    for (const path of ['/log', '/log/', '/activities/2024', '/movies', '/listening/2020', '/places']) {
      expect(inArchive(path)).toBe(true);
    }
    for (const path of ['/', '/photos', '/projects/wooter', '/about']) expect(inArchive(path)).toBe(false);
  });
});
