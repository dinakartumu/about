import { describe, expect, it } from 'vitest';
import { POSTER_GRIDS, SQUARE_GRIDS, gridCells, pickGrid, sizedUrl } from './collage';

describe('pickGrid', () => {
  it('takes the fullest grid the pictures can fill', () => {
    expect(pickGrid(203, POSTER_GRIDS)).toEqual({ cols: 9, rows: 3 });
    expect(pickGrid(26, POSTER_GRIDS)).toEqual({ cols: 8, rows: 3 });
    expect(pickGrid(11, POSTER_GRIDS)).toEqual({ cols: 5, rows: 2 });
    expect(pickGrid(12, SQUARE_GRIDS)).toEqual({ cols: 4, rows: 2 });
    expect(pickGrid(7, SQUARE_GRIDS)).toEqual({ cols: 2, rows: 1 });
  });
  it('has no grid for too few pictures', () => {
    expect(pickGrid(2, POSTER_GRIDS)).toBeNull();
    expect(pickGrid(1, SQUARE_GRIDS)).toBeNull();
  });
});

describe('gridCells', () => {
  it('covers the canvas exactly, even when the width does not divide evenly', () => {
    const cells = gridCells({ cols: 9, rows: 3 });
    expect(cells).toHaveLength(27);
    expect(cells[0]).toEqual({ left: 0, top: 0, width: 133, height: 210 });
    const last = cells[26];
    expect(last.left + last.width).toBe(1200);
    expect(last.top + last.height).toBe(630);
    expect(cells.slice(0, 9).reduce((sum, c) => sum + c.width, 0)).toBe(1200);
    for (let i = 1; i < 9; i++) expect(cells[i].left).toBe(cells[i - 1].left + cells[i - 1].width);
  });
});

describe('sizedUrl', () => {
  it('asks the CDN for the cell’s own size, as a JPEG', () => {
    expect(
      sizedUrl('https://cdn.example.com/cdn-cgi/image/width=240,height=360,fit=cover,format=auto,quality=85/watching/movies/1/original.jpg?v=1', 133, 210)
    ).toBe('https://cdn.example.com/cdn-cgi/image/width=133,height=210,fit=cover,format=jpeg,quality=85/watching/movies/1/original.jpg?v=1');
  });
  it('leaves other URLs alone', () => {
    expect(sizedUrl('https://example.com/a.jpg', 100, 100)).toBe('https://example.com/a.jpg');
  });
});
