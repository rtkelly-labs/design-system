import data from '@/generated/docs-data.json';
import type { Drawing, Mark } from '../../../../packages/design-system/src/lib/preview';

/**
 * The package's own description of itself — story titles, the sidebar
 * vocabulary and react-docgen-typescript's props — as written by
 * `scripts/generate-docs-data.mts`. Nothing in here is authored by the site.
 */

export interface CatalogueEntry {
  name: string;
  group: string;
  category: string | null;
  title: string;
  storyId: string;
  summary: string | null;
  drawing: Drawing | null;
}

export interface PropRow {
  name: string;
  type: string;
  required: boolean;
  defaultValue: string | null;
  description: string;
}

export interface ComponentDoc {
  name: string;
  description: string;
  file: string;
  props: PropRow[];
}

export const GROUPS = data.groups as readonly string[];
/** The groups the catalogue lists. */
export const CATALOGUED = data.catalogued as readonly string[];
export const CATEGORIES = data.categories as Partial<Record<string, readonly string[]>>;
export const CATALOGUE = data.catalogue as readonly CatalogueEntry[];
/** The kinds of mark in a catalogue drawing, in the order they are painted. */
export const MARKS = data.marks as readonly Mark[];
const COMPONENTS = data.components as Record<string, ComponentDoc>;

export { REPO_URL, STORYBOOK_URL } from './links';
import { REPO_URL, storybookUrl } from './links';

export function componentDoc(name: string): ComponentDoc {
  const doc = COMPONENTS[name];
  if (!doc) throw new Error(`No docgen record for ${name} — is it exported from src/components?`);
  return doc;
}

export function catalogueEntry(name: string): CatalogueEntry {
  const entry = CATALOGUE.find((e) => e.name === name);
  if (!entry) throw new Error(`No story titled .../${name} — the catalogue is read from story titles`);
  return entry;
}

export const storybookHref = (entry: CatalogueEntry) => storybookUrl(`/docs/${entry.storyId}--docs`);
export const sourceHref = (file: string) => `${REPO_URL}/blob/main/packages/design-system/${file}`;

/** `DESIGN.md` §1, parsed by the generator. The overview page prints it and adds nothing to it. */
export const MANIFESTO = data.manifesto as {
  line: string;
  lead: string;
  beliefs: { id: string; title: string; body: string; list?: { name: string; text: string }[]; rest?: string[] }[];
  not: string;
};

/** Each post's `##`/`###` headings, read from its `.mdx` file by the generator. */
export const POST_SECTIONS = data.posts as Record<string, { id: string; title: string; depth: 2 | 3 }[]>;
