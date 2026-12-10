import { describe, expect, it } from 'vitest';
import { indexDescription, indexJsonLd, indexMarkdown, setDescription, setJsonLd, setMarkdown, type SeoSet } from './photo-seo';

const url = (path: string) => `https://example.com${path}`;
const goa: SeoSet = {
  title: 'Goa',
  slug: 'goa',
  description: '',
  cover: 'photos/goa/a.jpg',
  date: '2025-12-20',
  photos: [
    { id: 'photos/goa/a.jpg', width: 3000, height: 2000, exif: { taken: '2025-12-18T10:00:00' } },
    { id: 'photos/goa/b.jpg', width: 2000, height: 3000, exif: { taken: '2025-12-20T17:30:00' } },
  ],
};
const berkeley: SeoSet = {
  title: 'Berkeley',
  slug: 'berkeley',
  description: 'The public stairways that thread the hills.',
  cover: 'photos/berkeley/a.jpg',
  date: '2023-05-07',
  photos: [{ id: 'photos/berkeley/a.jpg', width: 3000, height: 2000 }],
  sections: [{ title: 'Alley steps' }],
};

describe('descriptions', () => {
  it('describes a set by count, place and year', () => {
    expect(setDescription(goa)).toBe('2 photographs from Goa, 2025, by Dinakar Tumu.');
  });
  it('appends the set’s own description, and uses the singular', () => {
    expect(setDescription(berkeley)).toBe(
      '1 photograph from Berkeley, 2023, by Dinakar Tumu. The public stairways that thread the hills.'
    );
  });
  it('summarises the index, newest set first', () => {
    expect(indexDescription([berkeley, goa])).toBe('2 photosets, 3 photographs, by Dinakar Tumu: Goa, Berkeley.');
  });
});

describe('structured data', () => {
  it('lists every photograph of a set with a breadcrumb', () => {
    const [gallery, crumbs] = setJsonLd(goa, url);
    expect(gallery['@type']).toBe('ImageGallery');
    expect(gallery.url).toBe('https://example.com/photos/goa/');
    expect(gallery.image).toHaveLength(2);
    expect(gallery.image[0].dateCreated).toBe('2025-12-18T10:00:00');
    expect(gallery.image[0].contentUrl).toContain('photos/goa/a.jpg');
    expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(['Photos', 'Goa']);
  });
  it('lists the sets on the index, newest first', () => {
    const ld = indexJsonLd([berkeley, goa], url);
    expect(ld.mainEntity.itemListElement.map((i) => i.name)).toEqual(['Goa', 'Berkeley']);
    expect(ld.mainEntity.itemListElement[0].position).toBe(1);
  });
});

describe('markdown', () => {
  it('links each set and its Markdown twin from the index', () => {
    const md = indexMarkdown([berkeley, goa], url);
    expect(md).toContain('- [Goa](https://example.com/photos/goa/) ([Markdown](https://example.com/photos/goa.md)): 2 photos, 2025');
    expect(md.indexOf('[Goa]')).toBeLessThan(md.indexOf('[Berkeley]'));
    expect(md).toContain('1 photo, 2023. The public stairways that thread the hills.');
  });
  it('gives a set’s dates, count and sections', () => {
    expect(setMarkdown(goa, url)).toContain('- Taken: 2025-12-18 to 2025-12-20');
    expect(setMarkdown(goa, url)).not.toContain('## Sections');
    expect(setMarkdown(berkeley, url)).toContain('## Sections\n- Alley steps');
    expect(setMarkdown(berkeley, url)).not.toContain('- Taken:');
  });
});
