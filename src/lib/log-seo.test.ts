import { describe, expect, it } from 'vitest';
import {
  activitiesYearMeta,
  indexPageMeta,
  listeningYearMeta,
  logPageMeta,
  moviesYearMeta,
  nameList,
  placesYearMeta,
  yearPageMeta,
} from './log-seo';

const film = (title: string, rating: number | null, genres: string[] = []) => ({ title, rating, genres });

describe('nameList', () => {
  it('joins names, and counts the ones left out', () => {
    expect(nameList(['A'], 1, 'film', 'films')).toBe('A');
    expect(nameList(['A', 'B', 'C'], 3, 'film', 'films')).toBe('A, B and C');
    expect(nameList(['A', 'B'], 3, 'film', 'films')).toBe('A, B and 1 other film');
    expect(nameList(['A', 'B', 'C'], 1203, 'film', 'films')).toBe('A, B, C and 1,200 other films');
  });
});

describe('movies', () => {
  it('names the best rated films, the most recent first among equals', () => {
    const meta = moviesYearMeta(2025, [
      film('Newest', 3, ['Drama']),
      film('Loved', 5, ['Drama', 'Thriller']),
      film('Unrated', null, ['Comedy']),
      film('Also loved', 5, ['Thriller']),
      film('Fine', 4, ['Drama']),
    ]);
    expect(meta).toEqual({
      figure: '5 films',
      description:
        'Loved, Also loved, Fine and 2 other films, watched in 2025 by Dinakar Tumu. Mostly drama and thriller; average rating 4.3 of 5.',
    });
  });
  it('counts every screening but names a rewatched film once', () => {
    const meta = moviesYearMeta(2025, [film('Twice', 4), film('Twice', 4), film('Once', null)]);
    expect(meta?.figure).toBe('3 films');
    expect(meta?.description).toBe('Twice and Once, watched in 2025 by Dinakar Tumu. Average rating 4.0 of 5.');
  });
  it('leaves out what is not known, and has nothing to say about an empty year', () => {
    expect(moviesYearMeta(2025, [film('Only', null)])?.description).toBe('Only, watched in 2025 by Dinakar Tumu.');
    expect(moviesYearMeta(2025, [])).toBeNull();
  });
});

describe('activities', () => {
  const cities = [
    { title: 'Chennai', activities: 2 },
    { title: 'Goa', activities: 30 },
    { title: 'Bengaluru', activities: 13 },
    { title: 'Dharamshala', activities: 9 },
  ];
  it('leads with the busiest cities, then the totals', () => {
    const meta = activitiesYearMeta(
      2025,
      [
        { distanceMi: 13.12, durationS: 7200 },
        { distanceMi: 3.4, durationS: 3600 },
        { distanceMi: 0, durationS: 3600 },
      ],
      cities
    );
    expect(meta).toEqual({
      figure: '17 miles',
      description:
        'Goa, Bengaluru, Dharamshala and 1 other city: 3 activities over 17 miles in 2025, by Dinakar Tumu. 4 hours on the move; longest outing 13.1 miles.',
    });
  });
  it('copes with a year of gym sessions and no map', () => {
    expect(activitiesYearMeta(2020, [{ distanceMi: 0, durationS: 1500 }], [])).toEqual({
      figure: '1 activity',
      description: '1 activity in 2020, by Dinakar Tumu.',
    });
    expect(activitiesYearMeta(2020, [], cities)).toBeNull();
  });
});

describe('listening', () => {
  const artists = ['Anirudh', 'A.R. Rahman', 'Radiohead', 'Ilaiyaraaja'].map((name) => ({ name, detail: '' }));
  it('names the top artists and the most played album', () => {
    expect(listeningYearMeta(2025, 18204, artists, [{ name: 'Coolie', detail: 'Anirudh' }])).toEqual({
      figure: '18,204 plays',
      description:
        'Anirudh, A.R. Rahman, Radiohead and more: 18,204 plays in 2025, by Dinakar Tumu. Most played album: Coolie, by Anirudh.',
    });
  });
  it('says "and more" only when there is more', () => {
    expect(listeningYearMeta(2013, 1, artists.slice(0, 2), [])?.description).toBe(
      'Anirudh and A.R. Rahman: 1 play in 2013, by Dinakar Tumu.'
    );
    expect(listeningYearMeta(2013, 0, artists, [])).toBeNull();
  });
});

describe('places', () => {
  it('merges a city’s spellings before ranking', () => {
    const meta = placesYearMeta(
      2025,
      310,
      [
        { name: 'Goa', count: 40 },
        { name: 'Bangalore', count: 30 },
        { name: 'Bengaluru', count: 30 },
        { name: 'Chennai', count: 5 },
        { name: 'Mysuru', count: 2 },
      ],
      [
        { name: 'Coffee Shop', count: 50 },
        { name: 'Airport', count: 20 },
      ]
    );
    expect(meta).toEqual({
      figure: '310 check-ins',
      description:
        'Bengaluru, Goa, Chennai and more: 310 check-ins in 2025, by Dinakar Tumu. Mostly Coffee Shop and Airport.',
    });
    expect(placesYearMeta(2025, 0, [], [])).toBeNull();
  });
});

describe('pages', () => {
  const meta = { figure: '62 films', description: 'About 2025.' };
  it('puts the year’s figure in a year page’s title', () => {
    expect(yearPageMeta('movies', 2025, meta)).toEqual({
      title: 'Movies 2025: 62 films · Dinakar Tumu',
      description: 'About 2025.',
    });
    expect(yearPageMeta('movies', 2011, null).title).toBe('Movies 2011 · Dinakar Tumu');
  });
  it('describes last year on a front page whose year has not begun', () => {
    expect(indexPageMeta('movies', 2026, null, meta)).toEqual({
      title: 'Movies · Dinakar Tumu',
      description: 'About 2025.',
    });
    expect(indexPageMeta('movies', 2025, meta, null).title).toBe('Movies 2025: 62 films · Dinakar Tumu');
    expect(indexPageMeta('movies', 2026, null, null).description).toMatch(/^What Dinakar Tumu has been watching/);
  });
  it('sums the year up on /log', () => {
    expect(logPageMeta(2025, ['412 miles', '62 films', '18,204 plays']).description).toBe(
      '2025 in numbers: 412 miles, 62 films and 18,204 plays. Where Dinakar Tumu walked, what he watched and listened to, and where he went.'
    );
    expect(logPageMeta(2025, []).description).toMatch(/^Where Dinakar Tumu walked/);
  });
});
