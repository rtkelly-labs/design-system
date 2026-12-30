import type { IndexShellGroup, IndexShellPage, TocEntry } from '@rtkelly-labs/design-system';
import { CATEGORIES, POST_SECTIONS, catalogueEntry, storybookHref } from '@/lib/docs-data';
import { REPO_URL, STORYBOOK_URL } from '@/lib/links';
import type { SearchEntry } from '@/lib/search';
import { ARTICLES } from './articles';
import { catalogueSections } from './catalogue';
import { barChart } from './components/bar-chart';
import { button } from './components/button';
import { dataTable } from './components/data-table';
import { input } from './components/input';
import { modal } from './components/modal';
import { POSTS, type PostDef } from './posts';
import { SAMPLES, sampleHref } from './samples';
import type { ArticleDef, ComponentPageDef, Section } from './types';

/**
 * Every page on the site, and everything derived from the list: the index,
 * the pager order, the contents rail for each path, and the search index.
 * One list, so a page cannot be in the navigation and missing from search.
 */

export const COMPONENT_PAGES: readonly ComponentPageDef[] = [button, input, modal, dataTable, barChart];

/** The list of every component, which is also the index's Components section. */
export const CATALOGUE_HREF = '/docs/components';

export const componentHref = (page: ComponentPageDef) => `${CATALOGUE_HREF}/${page.slug}`;

export const propsSectionId = (name: string) => `props-${name.toLowerCase()}`;

/** A post's headings, as the generator read them from its `.mdx` file. */
export function postSections(href: string): Section[] {
  const sections = POST_SECTIONS[href];
  if (!sections) throw new Error(`No generated sections for ${href} — run \`pnpm generate\``);
  return sections;
}

/** A post as an article: its definition without the source file, plus the generated sections. */
export function postArticle(def: PostDef): ArticleDef {
  const { file, ...rest } = def;
  void file;
  return { ...rest, sections: postSections(def.href) };
}

/** Every page that has a lede and sections: the hand-written articles and the `.mdx` posts. */
const ARTICLE_PAGES = (): ArticleDef[] => [...ARTICLES, ...POSTS.map(postArticle)];

/** A component page's headings, in the order its template renders them. */
export function componentSections(page: ComponentPageDef): Section[] {
  return [
    { id: 'examples', title: 'Examples', depth: 2 },
    ...page.examples.map((e) => ({ id: e.id, title: e.title, depth: 3 as const })),
    { id: 'props', title: 'Props', depth: 2 },
    ...(page.props.length > 1
      ? page.props.map((name) => ({ id: propsSectionId(name), title: name, depth: 3 as const }))
      : []),
    { id: 'accessibility', title: 'Accessibility', depth: 2 },
  ];
}

const plain = (markup: string) => markup.replace(/`/g, '');

/** A page as the index lists it. Its headings are words it is found by. */
const indexed = (href: string, label: string, lede: string, sections: readonly Section[], keywords = ''): IndexShellPage => ({
  id: href,
  label,
  href,
  description: plain(lede),
  keywords: [keywords, ...sections.map((s) => s.title)].join(' '),
});

const indexedArticles = (group: string): IndexShellPage[] =>
  ARTICLE_PAGES()
    .filter((a) => a.group === group && a.href !== CATALOGUE_HREF)
    .map((a) => indexed(a.href, a.title, a.lede, a.sections, a.keywords));

/**
 * The index: every place in the docs, and the way out of them. Components are
 * filed by the category their Storybook title declares, in the order
 * `.storybook/sidebar.ts` gives the categories, so the site and Storybook use
 * one vocabulary and a recategorised story moves here without an edit. All of
 * them are listed; one with no page here goes to its Storybook docs. A group
 * with nothing in it is left out.
 */
export function buildIndex(): IndexShellGroup[] {
  const catalogue = ARTICLES.find((a) => a.href === CATALOGUE_HREF);
  if (!catalogue) throw new Error(`No article at ${CATALOGUE_HREF}`);
  const parts = catalogueSections().map((section) => ({
    // Everything here is a component, so that group's name says nothing.
    label: section.title.replace(/^Components \/ /, ''),
    items: section.entries.map((entry): IndexShellPage => {
      const page = COMPONENT_PAGES.find((p) => p.name === entry.name);
      return page
        ? indexed(componentHref(page), page.name, page.lede, componentSections(page), page.keywords)
        : { id: entry.storyId, label: entry.name, href: storybookHref(entry), description: plain(entry.description) };
    }),
  }));

  return [
    { label: 'Getting started', items: indexedArticles('Getting started') },
    {
      label: 'Components',
      items: [
        {
          id: catalogue.href,
          label: catalogue.title,
          href: catalogue.href,
          note: parts.reduce((n, part) => n + part.items.length, 0),
          keywords: catalogue.keywords,
          groups: parts,
        },
      ],
    },
    { label: 'Foundations', items: indexedArticles('Foundations') },
    { label: 'Guides', items: indexedArticles('Guides') },
    {
      label: 'Elsewhere',
      items: [
        { id: '/', label: 'Home', href: '/' },
        {
          id: '/examples',
          label: 'Examples',
          href: '/examples',
          note: SAMPLES.length,
          items: SAMPLES.map((s) => ({ id: sampleHref(s), label: s.title, href: sampleHref(s), description: plain(s.lede), keywords: s.components.join(' ') })),
        },
        { id: 'storybook', label: 'Storybook', href: STORYBOOK_URL },
        { id: 'github', label: 'GitHub', href: REPO_URL, keywords: 'source repository code' },
      ],
    },
  ].filter((group) => group.items.length > 0);
}

/** Every page that is written, in the order they are read: articles, posts, then components by category. */
export function readingOrder(): { label: string; href: string }[] {
  const order = CATEGORIES.Components ?? [];
  const at = (page: ComponentPageDef) => order.indexOf(catalogueEntry(page.name).category ?? '');
  return [
    ...ARTICLE_PAGES().map((a) => ({ label: a.title, href: a.href })),
    ...[...COMPONENT_PAGES]
      .sort((a, b) => at(a) - at(b) || a.name.localeCompare(b.name))
      .map((page) => ({ label: page.name, href: componentHref(page) })),
  ];
}

export function pagerFor(href: string) {
  const order = readingOrder();
  const at = order.findIndex((p) => p.href === href);
  return { prev: at > 0 ? order[at - 1] : undefined, next: at >= 0 ? order[at + 1] : undefined };
}

const toToc = (sections: readonly Section[]): TocEntry[] =>
  sections.map((s) => ({ id: s.id, title: s.title, depth: s.depth }));

/** The contents rail for every path, keyed by pathname. */
export function tocByPath(): Record<string, TocEntry[]> {
  const out: Record<string, TocEntry[]> = {};
  for (const article of ARTICLE_PAGES()) out[article.href] = toToc(article.sections);
  for (const page of COMPONENT_PAGES) out[componentHref(page)] = toToc(componentSections(page));
  return out;
}

export function searchIndex(): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const article of ARTICLE_PAGES()) {
    entries.push({
      id: article.href,
      title: article.title,
      trail: article.group,
      href: article.href,
      text: `${plain(article.lede)} ${article.keywords ?? ''}`,
    });
    for (const section of article.sections) {
      entries.push({
        id: `${article.href}#${section.id}`,
        title: section.title,
        page: article.title,
        trail: article.group,
        href: `${article.href}#${section.id}`,
        text: '',
      });
    }
  }
  for (const page of COMPONENT_PAGES) {
    const entry = catalogueEntry(page.name);
    const trail = [entry.group, entry.category].filter(Boolean).join(' / ');
    const href = componentHref(page);
    entries.push({
      id: href,
      title: page.name,
      trail,
      href,
      text: `${plain(page.lede)} ${page.keywords ?? ''} ${page.props.join(' ')}`,
    });
    for (const section of componentSections(page)) {
      const example = page.examples.find((e) => e.id === section.id);
      entries.push({
        id: `${href}#${section.id}`,
        title: section.title,
        page: page.name,
        trail,
        href: `${href}#${section.id}`,
        text: example ? plain(example.description) : '',
      });
    }
  }
  for (const sample of SAMPLES) {
    entries.push({
      id: sampleHref(sample),
      title: sample.title,
      trail: 'Examples',
      href: sampleHref(sample),
      text: `${sample.lede} ${sample.components.join(' ')}`,
    });
  }
  return entries;
}
