import { describe, expect, it } from 'vitest';
import { aboutMarkdown, aboutSections, paragraphHtml, plainText, profile, profileJsonLd } from './profile';

const url = (path: string) => `https://example.com${path}`;

describe('paragraphHtml', () => {
  it('turns Markdown links into anchors and leaves the rest as text', () => {
    expect(paragraphHtml('At [Pageloop](https://pageloop.ai), now.')).toBe(
      'At <a href="https://pageloop.ai">Pageloop</a>, now.'
    );
  });
  it('escapes HTML in text and in link words', () => {
    expect(paragraphHtml('a < b & [x<y](https://e.com/?a=1&b=2)')).toBe(
      'a &lt; b &amp; <a href="https://e.com/?a=1&amp;b=2">x&lt;y</a>'
    );
  });
  it('handles mailto links', () => {
    expect(paragraphHtml('[me@e.com](mailto:me@e.com)')).toBe('<a href="mailto:me@e.com">me@e.com</a>');
  });
});

describe('plainText', () => {
  it('keeps a link’s words and drops its address', () => {
    expect(plainText('At [Pageloop](https://pageloop.ai), now.')).toBe('At Pageloop, now.');
  });
});

describe('aboutMarkdown', () => {
  const md = aboutMarkdown(url);
  it('carries every paragraph of the page', () => {
    for (const s of aboutSections) for (const p of s.paragraphs) expect(md).toContain(p);
  });
  it('lists work, education and absolute links', () => {
    expect(md).toContain('- Founding Engineer, Pageloop (Bengaluru), 2024 — Present');
    expect(md).toContain(`- ${profile.education[0].degree}, ${profile.education[0].org}`);
    expect(md).toContain('[Photos](https://example.com/photos/)');
  });
});

describe('profileJsonLd', () => {
  it('describes a person with absolute URLs', () => {
    const ld = profileJsonLd(url);
    expect(ld['@type']).toBe('ProfilePage');
    expect(ld.mainEntity.name).toBe('Dinakar Tumu');
    expect(ld.mainEntity.image).toBe('https://example.com/portrait.jpg');
    expect(ld.mainEntity.sameAs).toContain('https://github.com/dinakartumu');
  });
});
