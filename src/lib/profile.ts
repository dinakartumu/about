/**
 * Who the site is about, written once. The About page renders it, /about.md
 * hands the same text to language models, and the About page's structured data
 * (schema.org Person) is built from the same facts.
 *
 * Paragraphs are plain text with Markdown links: [text](url).
 */
export const SITE_NAME = 'Dinakar Tumu';

export const profile = {
  name: 'Dinakar Tumu',
  jobTitle: 'Founding Engineer',
  employer: { name: 'Pageloop', url: 'https://pageloop.ai' },
  summary:
    'Engineer and photographer. Founding engineer at Pageloop, building an AI agent that keeps help-center articles up to date. Writing code since 2012.',
  email: 'dinakar91@gmail.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/dinakartumu' },
    { label: 'Twitter', href: 'https://x.com/dinakartumu' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/dinakartumu' },
  ],
  work: [
    { role: 'Founding Engineer', org: 'Pageloop', where: 'Bengaluru', period: '2024 — Present' },
    { role: 'Founding Engineer', org: 'Liscio', where: 'Remote', period: '2017 — 2023' },
    { role: 'Front End Developer', org: 'Wooter', where: 'New York', period: '2015 — 2017' },
  ],
  education: [
    { degree: 'M.S., Computer Science', org: 'New York Institute of Technology', period: '2013 — 2015' },
    { degree: 'B.Tech, Information Technology', org: 'Hindustan University', period: '2008 — 2012' },
  ],
} as const;

export interface AboutSection {
  key: 'intro' | 'now' | 'photography' | 'contact';
  /** No heading on the opening section. */
  heading?: string;
  paragraphs: string[];
}

export const aboutSections: AboutSection[] = [
  {
    key: 'intro',
    paragraphs: [
      "I build software for a living and take photographs for everything else. Right now I'm a founding engineer at [Pageloop](https://pageloop.ai), where we're building an AI agent for help-center operations. It reads what changed in your product — Linear issues, release notes, support tickets, Slack threads — and updates your Intercom and Zendesk articles in seconds, so support teams stop shipping outdated screenshots and stale FAQs.",
      "I've been writing code since 2012. I did my master's in Computer Science at NYIT in New York, and spent the better part of a decade shipping web, mobile, and desktop products across New York and the Bay Area — an Ionic app at Wooter, and six years at Liscio, where I built a desktop app and its Stripe and QuickBooks integrations.",
    ],
  },
  {
    key: 'now',
    heading: "What I'm working on",
    paragraphs: [
      "Right now I'm building [Nostaliga](https://nostaliga.app), an app that surfaces the memories tied to the music you listen to — the best ride, the most memorable trip, your favorite coffee shop, and everything in between — all reconstructed on your device.",
    ],
  },
  {
    key: 'photography',
    heading: 'Photography',
    paragraphs: [
      "I got into photography during my master's in New York. Every weekend a friend and I would pick a neighborhood — the West Village, DUMBO, wherever — and just walk it with our phones. It was the peak of iPhone photography, so we'd come home, edit everything in VSCO, and post it to the VSCO community.",
      'When I moved to the Bay Area I got into cycling, and during COVID I decamped to La Mesa in San Diego with friends, where wandering new neighborhoods on foot became the whole point again. Back in the Bay Area I kept up the long walks and the pictures, [posting them on Twitter](https://x.com/dinakartumu/status/1477819452141965313) along the way.',
      "I'm a big fan of colors, so the editing is half the fun: everything here was edited in Lightroom, where I like experimenting with different presets until the mood feels right.",
    ],
  },
  {
    key: 'contact',
    heading: 'Get in touch',
    paragraphs: [
      "I'm always happy to hear from people building thoughtful software — or just wanting to talk shop about cameras. Reach me at [dinakar91@gmail.com](mailto:dinakar91@gmail.com), or find me on [GitHub](https://github.com/dinakartumu) and [LinkedIn](https://www.linkedin.com/in/dinakartumu).",
    ],
  },
];

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A paragraph's text as HTML: escaped, with its [text](url) links as anchors. */
export function paragraphHtml(text: string): string {
  return text
    .split(/(\[[^\]]+\]\([^)\s]+\))/)
    .map((part) => {
      const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      return link ? `<a href="${escapeHtml(link[2])}">${escapeHtml(link[1])}</a>` : escapeHtml(part);
    })
    .join('');
}

/** A paragraph's text with its links reduced to their words. */
export const plainText = (text: string) => text.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');

/** The About page as Markdown, for /about.md. `url` makes a site path absolute. */
export function aboutMarkdown(url: (path: string) => string): string {
  const sections = aboutSections
    .map((s) => [s.heading ? `## ${s.heading}` : null, ...s.paragraphs].filter(Boolean).join('\n\n'))
    .join('\n\n');
  const work = profile.work.map((w) => `- ${w.role}, ${w.org} (${w.where}), ${w.period}`).join('\n');
  const education = profile.education.map((e) => `- ${e.degree}, ${e.org}, ${e.period}`).join('\n');
  const links = profile.links.map((l) => `- [${l.label}](${l.href})`).join('\n');
  return `# ${profile.name}

> ${profile.summary}

${sections}

## Where I've worked
${work}

## Education
${education}

## Elsewhere
${links}
- [Photos](${url('/photos/')}) ([Markdown](${url('/photos.md')}))
- [Projects](${url('/projects/')})
`;
}

/** schema.org ProfilePage for the About page. */
export function profileJsonLd(url: (path: string) => string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: url('/about/'),
    name: `About ${profile.name}`,
    mainEntity: {
      '@type': 'Person',
      '@id': `${url('/about/')}#person`,
      name: profile.name,
      url: url('/'),
      image: url('/portrait.jpg'),
      description: profile.summary,
      jobTitle: profile.jobTitle,
      worksFor: { '@type': 'Organization', name: profile.employer.name, url: profile.employer.url },
      alumniOf: profile.education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.org })),
      knowsAbout: ['Software engineering', 'Photography'],
      sameAs: profile.links.map((l) => l.href),
    },
  };
}
