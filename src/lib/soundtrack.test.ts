import { describe, expect, it } from 'vitest';
import { mergeTop, mergeWindows, soundtrackWindows } from './soundtrack';
import type { TopItem } from './rewind';

const item = (name: string, detail: string, playcount: number): TopItem => ({
  rank: 0,
  name,
  detail,
  playcount,
  image: null,
  link: null,
});

describe('soundtrackWindows', () => {
  it('reads a short trip as one window from the first day to the end of the last', () => {
    expect(
      soundtrackWindows(['2025-03-27T10:00:00.000Z', '2025-03-25T02:00:00.000Z', '2025-04-08T12:00:00.000Z']),
    ).toEqual([{ from: '2025-03-25T00:00:00.000Z', to: '2025-04-08T23:59:59.999Z' }]);
  });

  it('reads only the photo days of a set spread over months', () => {
    expect(
      soundtrackWindows(['2022-03-06T10:00:00.000Z', '2022-03-06T11:00:00.000Z', '2023-05-07T13:00:00.000Z']),
    ).toEqual([
      { from: '2022-03-06T00:00:00.000Z', to: '2022-03-06T23:59:59.999Z' },
      { from: '2023-05-07T00:00:00.000Z', to: '2023-05-07T23:59:59.999Z' },
    ]);
  });

  it('treats exactly three weeks as a trip and a day more as separate days', () => {
    expect(soundtrackWindows(['2024-01-01T00:00:00Z', '2024-01-21T00:00:00Z'])).toHaveLength(1);
    expect(soundtrackWindows(['2024-01-01T00:00:00Z', '2024-01-22T00:00:00Z'])).toHaveLength(2);
  });

  it('returns nothing when no photo has a date', () => {
    expect(soundtrackWindows([undefined, undefined])).toEqual([]);
  });
});

describe('mergeTop', () => {
  it('sums plays across windows, ranks by total and trims to the limit', () => {
    const merged = mergeTop(
      [
        [item('Song A', 'Artist 1', 3), item('Song B', 'Artist 2', 2)],
        [item('Song B', 'Artist 2', 4), item('Song C', 'Artist 3', 1)],
      ],
      2,
    );
    expect(merged.map((m) => [m.rank, m.name, m.playcount])).toEqual([
      [1, 'Song B', 6],
      [2, 'Song A', 3],
    ]);
  });

  it('keeps same-named items by different artists apart', () => {
    const merged = mergeTop([[item('Intro', 'A', 1)], [item('Intro', 'B', 1)]], 10);
    expect(merged).toHaveLength(2);
  });

  it('does not change the input lists', () => {
    const list = [item('Song A', 'Artist 1', 3)];
    mergeTop([list, [item('Song A', 'Artist 1', 2)]], 5);
    expect(list[0].playcount).toBe(3);
  });
});

describe('mergeWindows', () => {
  it('joins overlapping windows and keeps separate ones apart', () => {
    expect(
      mergeWindows([
        { from: '2022-04-04T18:00:00.000Z', to: '2022-04-04T19:00:00.000Z' },
        { from: '2022-04-01T10:00:00.000Z', to: '2022-04-01T11:00:00.000Z' },
        { from: '2022-04-04T18:30:00.000Z', to: '2022-04-04T20:00:00.000Z' },
      ])
    ).toEqual([
      { from: '2022-04-01T10:00:00.000Z', to: '2022-04-01T11:00:00.000Z' },
      { from: '2022-04-04T18:00:00.000Z', to: '2022-04-04T20:00:00.000Z' },
    ]);
  });

  it('keeps an enclosing window whole', () => {
    expect(
      mergeWindows([
        { from: '2022-04-04T18:00:00.000Z', to: '2022-04-04T21:00:00.000Z' },
        { from: '2022-04-04T18:30:00.000Z', to: '2022-04-04T19:00:00.000Z' },
      ])
    ).toEqual([{ from: '2022-04-04T18:00:00.000Z', to: '2022-04-04T21:00:00.000Z' }]);
  });
});
