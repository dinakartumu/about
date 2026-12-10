import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { indexMarkdown } from '../lib/photo-seo';

// The photos index as Markdown, for language models: every photoset with its
// count, year and description. Linked from the page's <head> and from llms.txt.
export const GET: APIRoute = async ({ site }) => {
  const sets = (await getCollection('photosets')).map((s) => s.data);
  return new Response(indexMarkdown(sets, (path) => new URL(path, site).href), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
