/**
 * What the design system exports, classified from the running module, not from a list.
 *
 * `analyse()` reads `src/index.ts` as the module and sorts every export into one of five classes, and
 * derives each composition part's parent mechanically. Three things consume it: the slot contract
 * (`slots.test.tsx`), the compendium's coverage test in `@rtkelly-labs/design-system-report`, and the
 * compendium's slot map. A NEW export is classified the moment it exists; nothing here is a list of
 * component names.
 *
 * Classes
 *   component  a standalone, visible component.
 *   part       a composition piece of a parent (TabsList of Tabs). Derived from, in order: a story's
 *              `subcomponents`, living in the parent's file, or a name prefix of a parent export.
 *   icon       one of `src/icons`: a single component under many names, whose slot is `icon`.
 *   provider   a context/wrapper with no visual of its own (name ends in Provider).
 *   nonvisual  hooks, tokens, utilities, classes, constants. Types are erased at runtime, so the type
 *              surface is the `api` evidence part's (scripts/evidence-api.mjs).
 */

import * as ds from '../index';
import * as icons from '../icons';
import { ACRONYM_COMPONENTS } from '../../scripts/slot-contract.mjs';

// Vite's `import.meta.glob`, typed locally: `vite/client` is not in this package's tsconfig, and
// vitest (the only thing that runs this file) provides the real one.
declare global {
  interface ImportMeta {
    glob<T = unknown>(pattern: string | string[], options?: { eager?: boolean }): Record<string, () => Promise<T>>;
  }
}

export type ExportClass = 'component' | 'part' | 'icon' | 'provider' | 'nonvisual';
export type PartBasis = 'story-subcomponent' | 'same-file' | 'name-prefix';

export interface ExportInfo {
  name: string;
  class: ExportClass;
  /** Set for a part. */
  parent?: string;
  basis?: PartBasis;
  /** Story files whose meta names this as `component`. */
  stories: string[];
}

const storyLoaders = import.meta.glob('../stories/**/*.stories.tsx');
const moduleExports = import.meta.glob(['../components/**/*.{ts,tsx}', '!**/*.test.*'], {
  eager: true,
}) as unknown as Record<string, Record<string, unknown>>;

const isClass = (v: unknown) => typeof v === 'function' && /^class\s/.test(Function.prototype.toString.call(v));
const isExotic = (v: unknown) => typeof v === 'object' && v !== null && '$$typeof' in v;

/** A component is a PascalCase, non-constant export that is a function component or a forwardRef/memo. */
export function isComponentExport(name: string, value: unknown): boolean {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name) || !(/[a-z]/.test(name) || ACRONYM_COMPONENTS.has(name))) return false;
  return (typeof value === 'function' && !isClass(value)) || isExotic(value);
}

export interface Analysis {
  exports: ExportInfo[];
  storyFiles: number;
  storyExports: number;
  /** Story-module namespace per story file, for the registry to cite. */
  byClass: Record<ExportClass, string[]>;
  /** The story modules whose meta names a component, for rendering it without Storybook. */
  storyModules: Map<string, Record<string, unknown>[]>;
}

const basename = (file: string) => file.replace(/^.*\//, '').replace(/\.tsx?$/, '');

/** Export to defining file, from the component modules themselves. */
function definingFiles(idOf: ReadonlyMap<unknown, string>): Map<string, string> {
  const fileOf = new Map<string, string>();
  for (const [file, mod] of Object.entries(moduleExports)) {
    for (const [k, v] of Object.entries(mod)) {
      if (idOf.get(v) === k && !fileOf.has(k)) fileOf.set(k, file);
    }
  }
  return fileOf;
}

/** What the story files say: which component each is about, and what they call its parts. */
async function readStories(idOf: ReadonlyMap<unknown, string>) {
  const stories = new Map<string, string[]>();
  const subOf = new Map<string, string>();
  const storyModules = new Map<string, Record<string, unknown>[]>();
  let storyExports = 0;
  for (const [file, load] of Object.entries(storyLoaders)) {
    const mod = (await load()) as Record<string, unknown> & {
      default?: { component?: unknown; subcomponents?: Record<string, unknown> };
    };
    storyExports += Object.keys(mod).filter((k) => k !== 'default').length;
    const owner = idOf.get(mod.default?.component);
    if (!owner) continue;
    stories.set(owner, [...(stories.get(owner) ?? []), file.replace(/^.*\/stories\//, '')]);
    storyModules.set(owner, [...(storyModules.get(owner) ?? []), mod]);
    for (const sub of Object.values(mod.default?.subcomponents ?? {})) {
      const name = idOf.get(sub);
      if (name && name !== owner) subOf.set(name, owner);
    }
  }
  return { stories, subOf, storyModules, storyExports };
}

const isProvider = (name: string) => name.endsWith('Provider');

/** The component a storyless export is a part of, if any. */
function parentOf(name: string, components: ReadonlySet<string>, subOf: ReadonlyMap<string, string>, file: string | undefined): Pick<ExportInfo, 'parent' | 'basis'> | undefined {
  if (subOf.has(name)) return { parent: subOf.get(name), basis: 'story-subcomponent' };
  const primary = file ? basename(file) : undefined;
  if (primary && primary !== name && components.has(primary) && !isProvider(primary)) return { parent: primary, basis: 'same-file' };
  const [prefix] = [...components]
    .filter((other) => other !== name && name.startsWith(other) && !isProvider(other))
    .sort((a, b) => b.length - a.length);
  return prefix ? { parent: prefix, basis: 'name-prefix' } : undefined;
}

export async function analyse(): Promise<Analysis> {
  const entries = Object.entries(ds as Record<string, unknown>);
  const found = entries.filter(([k, v]) => isComponentExport(k, v));
  const components = new Set(found.map(([k]) => k));
  const idOf = new Map<unknown, string>(found.map(([k, v]) => [v, k]));
  const fileOf = definingFiles(idOf);
  const { stories, subOf, storyModules, storyExports } = await readStories(idOf);

  const classify = (name: string): ExportInfo => {
    if (!components.has(name)) return { name, class: 'nonvisual', stories: [] };
    const own = stories.get(name) ?? [];
    if (name in icons) return { name, class: 'icon', stories: own };
    if (isProvider(name)) return { name, class: 'provider', stories: own };
    const parent = own.length === 0 ? parentOf(name, components, subOf, fileOf.get(name)) : undefined;
    return parent ? { name, class: 'part', stories: own, ...parent } : { name, class: 'component', stories: own };
  };
  const out = entries.map(([name]) => classify(name));

  const byClass: Record<ExportClass, string[]> = { component: [], part: [], icon: [], provider: [], nonvisual: [] };
  for (const e of out) byClass[e.class].push(e.name);
  return { exports: out, storyFiles: Object.keys(storyLoaders).length, storyExports, byClass, storyModules };
}
