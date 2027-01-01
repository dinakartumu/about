/**
 * /og/{movies|listening}/{year}.jpg — the link-preview collage for a year's
 * page: its best rated posters, or its most played artists. Only years with
 * enough pictures to fill a grid get one; the rest keep the site's default.
 */
import type { APIRoute } from 'astro';
import { renderCollage } from '../../../lib/collage';
import { COLLAGE_SECTIONS, yearCollage, type Collage } from '../../../lib/log-pages';

// Far enough back for every section; a year with nothing in it gets no path.
const EARLIEST_YEAR = 2000;

export async function getStaticPaths() {
  const currentYear = new Date().getUTCFullYear();
  const paths = [];
  for (const section of COLLAGE_SECTIONS) {
    for (let year = EARLIEST_YEAR; year <= currentYear; year++) {
      const collage = await yearCollage(section, year);
      if (collage) paths.push({ params: { section, year: String(year) }, props: { collage } });
    }
  }
  return paths;
}

export const GET: APIRoute = async ({ props }) => {
  const { grid, tiles } = (props as { collage: Collage }).collage;
  return new Response(await renderCollage(tiles, grid), {
    headers: { 'Content-Type': 'image/jpeg' },
  });
};
