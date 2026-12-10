import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { setMarkdown, type SeoSet } from '../../lib/photo-seo';

// One photoset as Markdown, for language models. A model cannot see the
// pictures, so this says what the set is: where, when, how many, its sections.
export const getStaticPaths: GetStaticPaths = async () =>
  (await getCollection('photosets')).map((s) => ({ params: { set: s.data.slug }, props: { set: s.data } }));

export const GET: APIRoute = ({ props, site }) =>
  new Response(setMarkdown(props.set as SeoSet, (path) => new URL(path, site).href), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
