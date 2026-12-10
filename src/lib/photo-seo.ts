/**
 * What search engines and language models are told about the photo pages: the
 * meta description, schema.org structured data, and a Markdown version of each
 * page. Pure functions over the photoset data, so they are unit-tested.
 */
import { photoUrl } from './images';
import { yearLabel } from './photoset';

export interface SeoPhoto {
  id: string;
  width: number;
  height: number;
  exif?: { taken?: string } | null;
}
export interface SeoSet {
  title: string;
  slug: string;
  description: string;
  cover: string;
  date: string;
  photos: SeoPhoto[];
  sections?: { title: string }[];
}

type Url = (path: string) => string;
const AUTHOR = 'Dinakar Tumu';
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const newestFirst = (sets: SeoSet[]) => sets.slice().sort((a, b) => b.date.localeCompare(a.date));

/** "25 photographs from Dharamshala, 2025, by Dinakar Tumu." plus the set's own description. */
export function setDescription(set: SeoSet): string {
  const lead = `${plural(set.photos.length, 'photograph', 'photographs')} from ${set.title}, ${yearLabel(set.photos, set.date)}, by ${AUTHOR}.`;
  return set.description ? `${lead} ${set.description}` : lead;
}

/** "14 photosets, 610 photographs, by Dinakar Tumu: Goa, Dharamshala, …" */
export function indexDescription(sets: SeoSet[]): string {
  const photos = sets.reduce((sum, s) => sum + s.photos.length, 0);
  const names = newestFirst(sets).slice(0, 6).map((s) => s.title).join(', ');
  return `${plural(sets.length, 'photoset', 'photosets')}, ${plural(photos, 'photograph', 'photographs')}, by ${AUTHOR}${names ? `: ${names}${sets.length > 6 ? ' and more' : ''}.` : '.'}`;
}

const author = (url: Url) => ({ '@type': 'Person', name: AUTHOR, url: url('/about/') });

/** schema.org ImageGallery for one photoset, with a breadcrumb back to Photos. */
export function setJsonLd(set: SeoSet, url: Url) {
  const page = url(`/photos/${set.slug}/`);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'ImageGallery',
      '@id': page,
      url: page,
      name: set.title,
      description: setDescription(set),
      datePublished: set.date,
      author: author(url),
      creator: author(url),
      isPartOf: { '@type': 'CollectionPage', '@id': url('/photos/'), name: 'Photos' },
      thumbnailUrl: photoUrl(set.cover, { width: 1200, height: 630, fit: 'cover', format: 'jpeg' }),
      image: set.photos.map((p) => ({
        '@type': 'ImageObject',
        contentUrl: photoUrl(p.id, { width: 2400, fit: 'scale-down' }),
        thumbnailUrl: photoUrl(p.id, { width: 480, fit: 'scale-down' }),
        creator: author(url),
        creditText: AUTHOR,
        copyrightNotice: `© ${AUTHOR}`,
        ...(p.exif?.taken ? { dateCreated: p.exif.taken } : {}),
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Photos', item: url('/photos/') },
        { '@type': 'ListItem', position: 2, name: set.title, item: page },
      ],
    },
  ];
}

/** schema.org CollectionPage listing every photoset, newest first. */
export function indexJsonLd(sets: SeoSet[], url: Url) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': url('/photos/'),
    url: url('/photos/'),
    name: `Photos by ${AUTHOR}`,
    description: indexDescription(sets),
    author: author(url),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: sets.length,
      itemListElement: newestFirst(sets).map((s, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: url(`/photos/${s.slug}/`),
        name: s.title,
      })),
    },
  };
}

/** The photos index as Markdown, for /photos.md. */
export function indexMarkdown(sets: SeoSet[], url: Url): string {
  const rows = newestFirst(sets)
    .map((s) => {
      const about = `${plural(s.photos.length, 'photo', 'photos')}, ${yearLabel(s.photos, s.date)}`;
      return `- [${s.title}](${url(`/photos/${s.slug}/`)}) ([Markdown](${url(`/photos/${s.slug}.md`)})): ${about}${s.description ? `. ${s.description}` : ''}`;
    })
    .join('\n');
  return `# Photos by ${AUTHOR}

> ${indexDescription(sets)}

Shot on walks and trips, and edited in Lightroom. Each set has its own page.

## Photosets
${rows}

## More
- [About ${AUTHOR}](${url('/about/')}) ([Markdown](${url('/about.md')}))
`;
}

/** One photoset as Markdown, for /photos/<slug>.md. */
export function setMarkdown(set: SeoSet, url: Url): string {
  const sections = set.sections?.length
    ? `\n## Sections\n${set.sections.map((s) => `- ${s.title}`).join('\n')}\n`
    : '';
  const taken = set.photos
    .map((p) => p.exif?.taken)
    .filter((t): t is string => typeof t === 'string')
    .sort();
  const span = taken.length
    ? taken[0].slice(0, 10) === taken[taken.length - 1].slice(0, 10)
      ? taken[0].slice(0, 10)
      : `${taken[0].slice(0, 10)} to ${taken[taken.length - 1].slice(0, 10)}`
    : null;
  return `# ${set.title}

> ${setDescription(set)}

- Page: ${url(`/photos/${set.slug}/`)}
- Photographs: ${set.photos.length}
${span ? `- Taken: ${span}\n` : ''}- Photographer: ${AUTHOR}
- Cover image: ${photoUrl(set.cover, { width: 1600, fit: 'scale-down' })}
${sections}
## More
- [All photosets](${url('/photos/')}) ([Markdown](${url('/photos.md')}))
- [About ${AUTHOR}](${url('/about/')}) ([Markdown](${url('/about.md')}))
`;
}
