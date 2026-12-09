/**
 * Tailwind for the harness's own pages: the judging page and the compendium.
 *
 * Their styling is utilities on the markup, like everything else in this app
 * (AGENTS.md, "Styling is Tailwind only"). They are not part of the Next.js
 * build, so they are compiled here, with the `compile` API of the `tailwindcss`
 * package the app already depends on, from the markup they actually ship: the
 * classes are read out of the given text the way Tailwind's own scanner reads
 * source (every token is a candidate; one that is not a utility generates
 * nothing). The output is kept in memory or inlined, never written into the
 * checkout.
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { compile } from 'tailwindcss';

const APP = path.join(import.meta.dirname, '..');

/** Tailwind itself, then the design system's tokens and role utilities (`bg-surface-raised`, `text-content-muted`, `border-edge-strong`). */
export const WITH_DESIGN_SYSTEM = '@import "tailwindcss";\n@import "@rtkelly-labs/design-system/theme.css";\n';

/** Tailwind alone. */
export const TAILWIND = '@import "tailwindcss";\n';

/** Every whitespace-, quote- or markup-delimited token in `text`. */
export function candidates(...texts: readonly string[]): string[] {
  const out = new Set<string>();
  for (const text of texts) {
    for (const token of text.split(/[\s"'`<>={};]+/)) if (token) out.add(token);
  }
  return [...out];
}

async function loadStylesheet(id: string, base: string) {
  const require = createRequire(path.join(base, 'noop.js'));
  // A bare `tailwindcss` names the package's `style` entry, which `require` does not read.
  const file = id === 'tailwindcss' ? require.resolve('tailwindcss/index.css') : id.startsWith('.') ? path.resolve(base, id) : require.resolve(id);
  return { path: file, base: path.dirname(file), content: readFileSync(file, 'utf8') };
}

/**
 * Compiles `entry` (`TAILWIND` or `WITH_DESIGN_SYSTEM`, plus anything Tailwind
 * cannot express) for the utilities used in `content`. Packages resolve from
 * `base`, this app by default, so the design system is the installed tarball.
 */
export async function tailwind(entry: string, content: readonly string[], base = APP): Promise<string> {
  const compiler = await compile(entry, { base, loadStylesheet });
  return compiler.build(candidates(...content));
}
