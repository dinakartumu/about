import type { APIRoute } from 'astro';
import { aboutMarkdown } from '../lib/profile';

// The About page as Markdown, for language models: the same text the page
// shows, without the layout. Linked from the page's <head> and from llms.txt.
export const GET: APIRoute = ({ site }) =>
  new Response(aboutMarkdown((path) => new URL(path, site).href), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
