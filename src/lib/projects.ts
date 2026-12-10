import data from '../data/projects.json';

/** One screenshot on a project's own page. */
export interface Shot {
  src: string;
  width: number;
  height: number;
  caption: string;
  alt: string;
}

/** A set of screenshots shown together: desktop pages stacked, phone screens side by side. */
export interface ShotGroup {
  title?: string;
  frame: 'web' | 'phone';
  shots: Shot[];
}

/** An entry in `src/data/projects.json`, in the order the list shows them. */
export interface Project {
  title: string;
  blurb: string;
  /** One year, or a span: "2015–2017", "2024–present". */
  year: string;
  /** Where the row links when the project has no page of its own here. */
  href?: string;
  /** The project's own mark; one without gets a tile with its initial. */
  logo?: string;
  /** Set for a project with its own page here, at /projects/<slug>. */
  slug?: string;
  /** "Website", "iOS and Android app": shown under the title on its page. */
  kind?: string;
  /** One set of screens… */
  frame?: 'web' | 'phone';
  shots?: Shot[];
  /** …or several, each under its own label (a website and an app, say). */
  groups?: ShotGroup[];
  /** Where the code or the thing itself still lives, when it does. */
  links?: { href: string; label?: string }[];
  /** How it came about, a paragraph per entry. */
  story?: string[];
}

export const projects = data as Project[];

/** A project's screenshot groups, whichever way its entry lists them. */
export const groupsOf = (p: Project): ShotGroup[] =>
  p.groups ?? (p.shots?.length ? [{ frame: p.frame ?? 'web', shots: p.shots }] : []);

/** "pageloop.ai" for a link to another site; null for a path on this one. */
export const hostOf = (href: string): string | null =>
  href.startsWith('/') ? null : new URL(href).hostname.replace(/^www\./, '');
