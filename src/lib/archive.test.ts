import { describe, expect, it } from 'vitest';
import {
  annularSector,
  cityChapters,
  hashHue,
  recordMonths,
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

  it('lifts a near-black artwork colour into the readable band', () => {
    expect(tuneColor('#020101', 'x')).toBe('hsl(0 33% 42%)');
  });

  it('pulls a near-white colour down', () => {
    expect(tuneColor('#fdfdfd', 'x')).toBe('hsl(0 30% 62%)');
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
