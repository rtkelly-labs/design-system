import type { ArticleDef } from './types';

/**
 * A post is an `.mdx` page under `src/app/`. Its sections are not declared
 * here: `scripts/generate-docs-data.mts` reads them from the file's `##` and
 * `###` headings, so an anchor cannot drift from the contents rail.
 *
 * Type imports only — the generator loads this file directly under Node.
 */
export interface PostDef extends Omit<ArticleDef, 'sections'> {
  /** Path under `src/app/`. */
  file: string;
}

export const POSTS: readonly PostDef[] = [
  {
    file: 'docs/foundations/colour/page.mdx',
    href: '/docs/foundations/colour',
    title: 'Colour',
    group: 'Foundations',
    lede: 'Colour is addressed by role. Ten hues per Level, and every role pair measured.',
    keywords: 'colour color hue palette role contrast WCAG APCA Level slate sketch',
  },
  {
    file: 'docs/guides/architecture/page.mdx',
    href: '/docs/guides/architecture',
    title: 'Drawing architecture',
    group: 'Guides',
    lede: 'Four ways to draw a codebase, the C4 levels to draw it at, and what every drawing has to say.',
    keywords: 'architecture C4 diagram dependency graph map matrix circle chord wheel treemap size codebase visualisation visualization',
  },
  {
    file: 'docs/guides/choosing-a-chart/page.mdx',
    href: '/docs/guides/choosing-a-chart',
    title: 'Choosing a chart',
    group: 'Guides',
    lede: 'Bring some rows, say what you want to know, and leave with a chart and its code.',
    keywords: 'chart graph plot data visualisation visualization csv percentile p95 latency histogram heatmap line bar scatter which wizard',
  },
];
