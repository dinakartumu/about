/**
 * Link-preview collages: a year's posters or artist pictures tiled edge to
 * edge into one 1200×630 JPEG, made at build time with sharp. The image CDN
 * crops each tile to its cell, so sharp only has to place them.
 */

export const COLLAGE_WIDTH = 1200;
export const COLLAGE_HEIGHT = 630;

export interface Grid {
  cols: number;
  rows: number;
}
export interface Tile {
  url: string;
  /** Shown behind the picture, and instead of it if the download fails. */
  color: string;
}
export interface Cell {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Grids whose cells are close to a film poster's 2:3, fullest first. */
export const POSTER_GRIDS: Grid[] = [
  { cols: 9, rows: 3 },
  { cols: 8, rows: 3 },
  { cols: 6, rows: 2 },
  { cols: 5, rows: 2 },
  { cols: 3, rows: 1 },
];
/** Grids whose cells are close to square, for artist pictures. */
export const SQUARE_GRIDS: Grid[] = [
  { cols: 4, rows: 2 },
  { cols: 2, rows: 1 },
];

/** The fullest grid that `count` pictures can fill, or null if none can. */
export function pickGrid(count: number, grids: Grid[]): Grid | null {
  return grids.find((g) => g.cols * g.rows <= count) ?? null;
}

/** Every cell of a grid, row by row, covering the canvas with no gaps. */
export function gridCells(grid: Grid, width = COLLAGE_WIDTH, height = COLLAGE_HEIGHT): Cell[] {
  const edge = (i: number, n: number, span: number) => Math.round((i * span) / n);
  const cells: Cell[] = [];
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const left = edge(c, grid.cols, width);
      const top = edge(r, grid.rows, height);
      cells.push({
        left,
        top,
        width: edge(c + 1, grid.cols, width) - left,
        height: edge(r + 1, grid.rows, height) - top,
      });
    }
  }
  return cells;
}

/**
 * The same CDN picture cropped to `width`×`height` as a JPEG: swaps the
 * options segment of a `/cdn-cgi/image/<options>/…` URL. Other URLs are
 * returned unchanged and resized after download.
 */
export function sizedUrl(url: string, width: number, height: number): string {
  return url.replace(
    /\/cdn-cgi\/image\/[^/]+\//,
    `/cdn-cgi/image/width=${width},height=${height},fit=cover,format=jpeg,quality=85/`
  );
}

async function download(url: string): Promise<Buffer | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    } catch {
      // Try once more, then leave the tile as its colour.
    }
  }
  return null;
}

/**
 * The collage as JPEG bytes. A picture that will not download leaves its
 * tile as a block of its colour rather than failing the build.
 */
export async function renderCollage(tiles: Tile[], grid: Grid): Promise<Buffer> {
  const { default: sharp } = await import('sharp');
  const cells = gridCells(grid);
  const layers = await Promise.all(
    cells.map(async (cell, i) => {
      const tile = tiles[i];
      const block = { width: cell.width, height: cell.height, channels: 3 as const, background: tile.color };
      const bytes = await download(sizedUrl(tile.url, cell.width, cell.height));
      let input: Buffer;
      try {
        if (!bytes) throw new Error('no picture');
        input = await sharp(bytes).resize(cell.width, cell.height, { fit: 'cover' }).flatten({ background: tile.color }).png().toBuffer();
      } catch {
        input = await sharp({ create: block }).png().toBuffer();
      }
      return { input, left: cell.left, top: cell.top };
    })
  );
  return sharp({
    create: { width: COLLAGE_WIDTH, height: COLLAGE_HEIGHT, channels: 3, background: '#111111' },
  })
    .composite(layers)
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}
