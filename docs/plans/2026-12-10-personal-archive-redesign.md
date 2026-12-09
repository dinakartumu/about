# A Collection of Days — Personal Archive Redesign

**Date:** 2026-12-10  
**Status:** Proposed — design review required  
**Scope:** Music, movies, places, activities, archive navigation and a cross-collection date view  
**Site:** https://dinakartumu.com/activities/

## 1. Goal and design thesis

Replace borrowed visual patterns with an identity derived from the actual collection. Treat the site as a curated digital museum of a life, not a dashboard for Last.fm, movie trackers, check-ins or workouts. Music, cinema, places and movement are different ways of remembering time. The archive can share the memory-first philosophy of Nostaliga without exposing its private data.

**Design rule: every collection should have one signature artifact that only the owner's data can produce.**

- Use personal street photography, listening history, film choices and safely publishable GPS geometry as the raw material.
- Avoid default album-cover grids, poster walls, oversized KPI cards and generic pin maps as the primary experience. Keep compact lists as useful alternative views.
- Combine editorial typography, analog archival references and restrained, tactile interactions; avoid elaborate skeuomorphism that hinders navigation.
- Each collection should be recognizable, usable on mobile, searchable and safe to publish.

This proposal is based on the preceding 13-page concept report, *A Collection of Days*. The individual music, movie and places pages have not received a verified layout audit. Illustrative wireframes below are schematic, not live records or final assets.

## 2. Archive entrance and information architecture

Give the collections a shared front door. Each room should have a different browsing metaphor but common year navigation, typography and interaction patterns.

```text
DINAKAR / ARCHIVE                              INDEX / ALL YEARS

Things I've collected along the way.

  01 Music                    02 Cinema
  [listening fingerprints]    [screening ticket]

  03 Places                   04 Movement
  [city photograph / map]     [route silhouette]

                 Explore a random day →
```

- Four previews show actual public artifacts, not generic icons or stats panels.
- Persistent navigation: Archive, Music, Cinema, Places, Movement.
- Preserve existing public URLs and links wherever practical; audit before deciding on any new routes. Use permanent redirects for intentional renames.
- Hierarchy: archive → collection → year/city/record. The date view connects collections without replacing their dedicated experiences.
- Year, date, view mode and filters should be shareable via URLs; back navigation restores filter and scroll state.
- Optional experiment: archival drawers or small custom Macintosh-inspired icons, not a mandatory 3D navigation experience.

## 3. Music — The listening room

**Signature artifact:** a year of listening fingerprints.

```text
MUSIC / 2026
A year in sound.

 JAN       FEB       MAR       APR       MAY       JUN
 [glyphs]  [glyphs]  [glyphs]  [glyphs]  [glyphs]  [glyphs]
 JUL       AUG       SEP       OCT       NOV       DEC
 [glyphs]  [glyphs]  [glyphs]  [glyphs]  [glyphs]  [glyphs]

 Selected day → time / track / artist
 A recurring obsession        Artists / Albums / Days
```

### Default experience
- Render a year as 12 small calendar groups containing one glyph per date. Encode daily play counts as height or density; subdivisions can encode time-of-day bins, with color indicating a stable artist/category.
- Supply a legend with exact meanings and scale; this is listening-event visualization, not an audio waveform. Keep scales fixed or explicitly disclose changes when comparing years.
- Hover or focus a day for date, play count and leading artist; activate it to open a chronological track history. Clearly distinguish empty days from unavailable data.
- Show top artists, albums and counts below the main artwork. Album art is reserved for selected details.
- On narrow screens show a month-at-a-time view or a compact calendar plus an accessible equivalent list. Provide keyboard controls and meaningful labels.

### Secondary experiences
- Record shelf: album spines sized by play count, revealing album detail on selection.
- Musical obsessions: clusters of repeat listens in a clearly defined period, with thresholds and dates explained.
- Soundtrack of my life: compare listening across years or curated life chapters.
- Time machine: revisit a day from previous years and open the corresponding public records.

### Data / rendering
Normalize stable track/artist IDs, album reference, timestamps and source. Preserve repeat listens as separate events. Aggregate by a documented calendar timezone. Generate deterministic SVG glyphs during build; interactive overlays should be lightweight. Use stable artist colors with a non-color encoding and fallback labels.

**First-release acceptance:** every public listening day is discoverable, counts match public data, day selection works by keyboard and touch, and no-cover/missing-source cases remain usable.

## 4. Movies — The private cinematheque

**Signature artifact:** a chronological screening-ticket diary with a featured film strip.

```text
CINEMA / 2026
A life through cinema.

 [ film frame ] [ film frame ] [ film frame ]
  ← Previous screening       Next screening →

 SCREENING / DATE
 Film title                     Release year / Director
 [palette if available]         Runtime / Rating / Note

 DATE          TITLE            DIRECTOR        DETAILS
 ...           ...              ...             ...
```

### Default experience
- Treat the page like an independent cinema program: warm charcoal, cream ticket surfaces, restrained serif titles and monospace screening metadata.
- Feature one selected screening with widescreen frames rather than a poster wall. Include a chronological diary of ticket-like rows below.
- Tickets contain watched date, film title, release year, director, runtime (if available), rating and personal note (when deliberately public). Link to a stable film detail.
- Rewatches are distinct screening events; optionally group them by film in a secondary view.
- Film-strip controls must work using buttons, keyboard and optional swipe. On mobile show the selected screening and a vertical diary.

### Secondary experiences
- Director journeys: watched films versus a known filmography, with coverage clearly indicated.
- Palette browsing: extract colors from legitimately usable stills, not arbitrary images; disclose source and extraction method.
- Personal cinema diary: notes about cinematography, a scene or a film's significance.
- Digital screening tickets as shareable artifacts (optional).

### Media and rights
Verify image provider terms, attribution and rights before using stills or album artwork. If no suitable imagery exists, use a typographic ticket or personal note. Don't invent ratings, notes, watch dates or palettes. Store film identity separately from screening events.

**First-release acceptance:** screenings remain browsable without image assets, rewatches remain distinct, and a specific screening is reachable by a stable link.

## 5. Places — A personal atlas

**Signature artifact:** city chapters with personal photography and deliberately curated places.

```text
PLACES / CITY CHAPTER
Somewhere, once.

 [public, schematic city map]      City / Country
                                   Date range
                                   [personal photographs]

 Familiar places →                 Browse all visits →
 [postcard] [postcard]             Map / List
```

### Default experience
- Organize visits by city/country as chapters instead of a global pin map. A chapter contains a curated map, a photo essay, an optional note and a public place list.
- Use muted cartography and sparse markers; photographs should be drawn from the owner's own approved collection where possible.
- Show repeat visits as familiar places (cafes, bookstores, parks, etc.) only when deliberately published. Offer a chronological list for precise lookup.
- Postcards: show a public photograph and short note; expand to reveal category, public visit history and an optional map link. Avoid mandatory flip animations.
- Optional city-era timeline and custom stamps.

### Data / privacy
Normalize city, country, stable venue ID, category, visit date and approved public media. Group by stable IDs rather than names. Exclude home, workplace and sensitive venues; omit or coarsen coordinates, strip GPS metadata from published media, and delay or aggregate visits where appropriate. A normalized record is not permission to publish it. Do not infer private routines or show live location.

**First-release acceptance:** city chapters work on touch and keyboard, maps have a list alternative, and privacy tests confirm that private locations and hidden metadata cannot be recovered from rendered output or public assets.

## 6. Activities / movement — The art of movement

**Signature artifact:** a gallery of GPS route silhouettes without underlying maps.

```text
MOVEMENT / 2026
Everywhere my feet took me.

 All / Walk / Run / Ride          Year / City     Gallery / List

 [route silhouette]   [route silhouette]   [route silhouette]
 Date / Type          Date / Type          Date / Type
 Distance / Duration  Distance / Duration  Distance / Duration

 [Selected route] → public geometry, summary, replay (optional)
```

### Default experience
- Display small, elegant route silhouettes with date, type, distance and duration where available.
- Filter by year, city and activity type. Retain a compact list for large activity histories and link to record details.
- Project coordinates to a suitable planar coordinate system, simplify geometry, preserve aspect ratio and north orientation, and fit to a consistent SVG viewBox. If normalized to a tile, don't imply that visual sizes are geographically comparable; provide an explicit scale when comparing distances.
- Detail view: approved route geometry, distance, duration, optional elevation and approved photos/music from the same period.
- Use static SVG thumbnails with lightweight controls. Lazy-load detailed maps only if needed.

### Secondary experiences
- Replay route from start to finish with play/pause and scrub; show a completed static route with reduced motion.
- Annual poster: overlay public routes for a city on a common projection and extent; alternatively tile normalized silhouettes for a print-ready artwork.
- City footprints: a curated composite of neighborhoods explored, after privacy review.
- Walking diary: attach explicitly public photos and music from the same time period without inferring causation.

### Privacy
Trim or mask sensitive segments before generating any public thumbnail, detail geometry or cache. Never publish raw private GPX or high-resolution private coordinates. Normalizing a route shape is not sufficient anonymization. Hide routes where safe publication cannot be established. Evaluate aggregate route overlays for re-identification risk.

**First-release acceptance:** route gallery has consistent proportions, distance labels are accurate, all filter/list/detail states are reachable, and sensitive endpoints are absent from every public artifact.

## 7. Time machine — A day across everything

The strongest shared interaction: connect actual, deliberately public events from different collections by calendar date.

```text
ARCHIVE / DAY VIEW
[Selected date]

 Music        Public listening events
 Photography  Approved photographs
 Movement     Approved activity summary
 Cinema       Public screenings
 Places       Curated visits, if safe

 Previous recorded day     Random public day     Next recorded day
                    On this date in other years
```

- Open a date picker from any collection; support previous/next recorded day, random public day and same calendar date in prior years.
- Prefer a photograph or short note as the opening anchor when available; chronological events supply context.
- Define an explicit timezone policy. Retain source-local date where appropriate; never invent a time for date-only events. Deterministically order ties.
- Skip empty groups. Distinguish no public events from unavailable source data without leaking counts of hidden records.
- Build the date index only from the public projection. Cross-source correlations may expose routines even when each item seems harmless; review combined outputs.
- Keep independent collection views and stable date/record links.

## 8. Shared visual system — The analog archive

| Token | Proposed direction |
|---|---|
| Paper | #F4F0E6 |
| Ink | #292923 |
| Rust | #8B4938 |
| Olive | #78816A |
| Sand | #BBA484 |
| Display | Newsreader or Instrument Serif; 48–72px desktop, 36–44px mobile |
| Body/UI | Inter or existing neutral sans-serif; 16–18px body, 14–16px controls |
| Metadata | IBM Plex Mono; 11–13px dates/labels, larger for essential info |
| Grid | 12-column desktop, 6-column tablet, 4-column mobile |
| Spacing | 4px base, 24–48px gutters where space permits |
| Surfaces | Thin rules, subtle texture if legible, modest radii, no heavy shadows |
| Motion | 150–250ms purposeful transitions; respect reduced motion |
| Dark mode | Warm charcoal and off-white text; independently test contrast |

These are candidate tokens, not finalized design decisions. Prototype against the existing photo-forward site and keep the shared global identity intact. Olive and sand may be decorative rather than small-text colors. Use original imagery and iconography, not copies of another designer's layouts or assets.

### Shared component candidates
ArchiveHeader, YearSelector, SectionIntro, ArtifactCard, DateLabel, CollectionFilter, DetailPanel, ViewToggle, EmptyState, SourceNote. Share focus and navigation behavior; keep artifact renderers specialized.

### Responsive interaction rules
- Desktop: spacious editorial composition; detail panels retain overview context and have stable record links.
- Tablet: collapse grids as space requires.
- Mobile: one primary artifact per row, compact month navigation, full-page details or properly labelled sheets.
- Keyboard/touch: native links and buttons; visible focus, no hover-only content; aim for 44px touch targets.
- Motion and color: reduced-motion alternative, textual equivalents, WCAG AA contrast targets.
- Loading/errors: stable aspect ratios, readable fallback text, distinguish stale/unavailable data from empty data.

## 9. Technical direction for this repository

Repository review confirms Astro 5, React 19 integration, Cloudflare R2 photo serving, a photo import script and existing build/cache and walk-map scripts. Reuse existing architecture and public asset pipeline instead of introducing another framework or data store by default. Current individual page modules, source adapters, existing privacy controls and URL shapes still need a detailed audit.

Proposed flow:

```text
Source adapters → Normalize → Public allowlist / privacy / rights
                  → Precomputed yearly / city / date indexes
                  → Astro pages + SVG + progressive interactive islands
```

### Conceptual event contract (adapt to existing schemas)
```ts
type ArchiveKind = 'music' | 'cinema' | 'place' | 'movement' | 'photo';

type ArchiveEvent = {
  id: string;
  kind: ArchiveKind;
  title: string;
  localDate: string;       // YYYY-MM-DD, documented policy
  occurredAt?: string;    // ISO timestamp when known
  timezone?: string;
  media?: PublicMedia[];
  attributes: PublicAttributes; // discriminated union per kind
};
```

The example types are conceptual, not compilable until the kind-specific media and attributes contracts are defined. Keep source IDs, private coordinates, raw provider responses, credentials, visibility flags and sync metadata in internal records. Public events must be generated via kind-specific allowlists, not by hiding fields in CSS or filtering only after hydration. Preserve event IDs and repeat plays/rewatches; deduplicate only confidently matching cross-source records.

### Implementation approach
- Audit current route tree, global styles, data adapters, cache scripts, photo manifests and current assets. Record a URL compatibility matrix.
- Keep existing Astro rendering conventions. Render default overview and list states as static markup; use React islands or small native scripts only for rich interactions that need them.
- Precompute fingerprints, simplified safe SVG routes, city/year/day indexes and optional aggregates. Cache expensive artifacts with explicit invalidation.
- Use existing photo delivery and responsive images; check whether all assets are appropriate for the public archive. Lazy-load maps, images and heavy detail views; paginate or progressively render long histories.
- No new service, integration, dependencies or infrastructure is approved by this proposal.
- Confirm provider terms, map attribution, rights, source failures and manual curation. Avoid publishing raw source dumps or credentials.

### Verification
- Unit tests: date grouping (including timezone boundaries and leap days), repeat events/deduplication, deterministic glyph rendering, geometry projection/normalization, empty/missing source states and privacy transforms.
- Integration: public indexes agree with public detail pages; existing links work; year/filter/deep links and previous/next/random day behave correctly.
- Inspect built HTML, JSON, SVG, images/EXIF, static assets and caches for hidden fields or sensitive geometry, not just UI output.
- Run `npm run test` and `npm run build` after implementation. Review mobile/desktop layouts, keyboard, reduced motion, slow network and media fallbacks. Establish existing performance baselines before setting numeric budgets.
- Test that private records are excluded from both individual and cross-source/aggregate views.

## 10. Implementation roadmap

| Phase | Deliverables | Exit criteria |
|---|---|---|
| 1. Foundation | Audit routes/data/assets; visual prototypes; tokens; shared shell; archive index | Approved direction, URL compatibility plan, responsive shell |
| 2. Music & cinema | One-year fingerprints, day details, screening tickets and featured film strip | Two distinct accessible experiences with real approved data |
| 3. Places & movement | City chapters, photo treatment, public location policy, safe route gallery | Atlas and routes work without exposing sensitive data |
| 4. Connect | Date view, random public day, same-date history, deep links | Public dataset only; accessibility and responsive checks pass |
| 5. Experiments | Record-spine shelves, director journeys, postcards, replay, printable posters, cabinet navigation | Retain only experiments that improve discovery |

### First-release checklist
- [ ] Audit existing pages, URLs and source availability before changing production UI.
- [ ] Approve visual tokens and one representative prototype per collection.
- [ ] Preserve existing route behavior or document redirects.
- [ ] Establish public-data policies and implement/test the allowlist before artifact generation.
- [ ] Music: listening fingerprints plus day detail and compact list.
- [ ] Cinema: chronological tickets plus featured film strip and detail.
- [ ] Places: city chapters, own photographs, curated places and safe map/list.
- [ ] Movement: normalized safe GPS silhouettes with list and details.
- [ ] Archive: editorial landing, shared year/date navigation and public-only time machine.
- [ ] Verify asset rights and attribution, mobile layout, keyboard, contrast and reduced motion.
- [ ] Run existing tests/build and review generated public artifacts for sensitive information.
- [ ] Conduct a small visitor test: find a known record, discover an interesting one, and understand the visualization without help.

## 11. Open decisions

1. Which historical sources and records are actually available in the repository, at what granularity?
2. Which records, media and route segments may be published, at what delay and precision?
3. Which current URLs, layout elements and photo infrastructure must be retained?
4. Which stills, album art, fonts and map sources are licensed for the intended use?
5. Which date/timezone semantics and artist color mapping should be standardized?
6. How far should the analog visual treatment go relative to the existing dark, photo-forward identity?
7. Should the first rollout prioritize music/cinema or another collection after the page audit?

## 12. Success criteria

Visitors can identify a collection without service branding, discover a personal artifact on the first screen and find a specific record in a few actions. Every view works on mobile and with a keyboard or reduced motion. No private record or derived representation is accessible publicly. The result should feel unmistakably like the owner's archive, not a restyled third-party tracker.

**This is a design proposal, not a production implementation or verified audit of every current page.** All schematic examples use placeholders rather than asserted personal records. Do not treat optional experiments, font candidates or proposed components as approved implementation commitments.
