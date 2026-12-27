/**
 * The manifesto, read out of `DESIGN.md` §1.
 *
 * Storybook's landing page, the manifesto PDF and the docs site all print this
 * section. They parse it instead of restating it, because four hand-written
 * copies of the same claims had drifted apart. So the shape of the section is a
 * contract, and `parse` throws when it is broken:
 *
 *   ## 1. The manifesto
 *   **The line.** The lead.
 *   ### A belief          (one or more: a paragraph, or one with a numbered list and a last line)
 *   **What it is not.** …
 *
 * Pure text in, data out: each caller reads the file its own way.
 */

export interface Belief {
  /** Stable key, from the heading. A page uses it to put a specimen beside the belief. */
  id: string;
  title: string;
  /** One paragraph. May hold `code`, which `inlineParts` splits out. */
  body: string;
  /** A numbered list after it, each item opening with its name in bold. */
  list?: { name: string; text: string }[];
  /** The line after the list. */
  close?: string;
}

export interface Manifesto {
  /** The opening line, in bold in the source. */
  line: string;
  lead: string;
  beliefs: Belief[];
  /** What follows "What it is not.". */
  not: string;
}

const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function parseManifesto(designMd: string): Manifesto {
  const section = /^## 1\. The manifesto\n([\s\S]*?)(?=^## )/m.exec(designMd.replace(/\r\n?/g, '\n'))?.[1];
  if (!section) throw new Error('DESIGN.md has no "## 1. The manifesto" section.');

  const [, body, not] = /^([\s\S]*)^\*\*What it is not\.\*\*([\s\S]*)$/m.exec(section) ?? [];
  if (!body || !not) throw new Error('DESIGN.md §1 must end with a "**What it is not.**" paragraph.');

  const [intro = '', ...blocks] = body.split(/^### /m);
  const [, line, lead] = /^\*\*(.+?)\*\*([\s\S]+)$/.exec(intro.trim()) ?? [];
  if (!line || !lead) throw new Error('DESIGN.md §1 must open with its line in bold, then a lead.');

  const beliefs = blocks.map((block) => {
    const [title = '', ...rest] = block.split('\n');
    const text = rest.join('\n').trim();
    const [first = '', items, close, ...more] = text.split(/\n\s*\n/);
    const belief = { id: slug(title), title: title.trim(), body: flat(first) };
    if (first && items === undefined) return belief;
    const list = items?.split(/^\d+\. /m).filter(Boolean).map((item) => /^\*\*(.+?)\*\*([\s\S]+)$/.exec(item.trim()));
    if (!first || !close || more.length > 0 || !list?.every((item) => item !== null)) {
      throw new Error(`DESIGN.md §1, "${title}": a belief is one paragraph, or a paragraph, a numbered list and a last line.`);
    }
    return { ...belief, list: list.map(([, name = '', rest = '']) => ({ name: flat(name), text: rest.replace(/\s+/g, ' ').trimEnd() })), close: flat(close) };
  });
  if (beliefs.length === 0) throw new Error('DESIGN.md §1 states no beliefs.');

  return { line: flat(line), lead: flat(lead), beliefs, not: flat(not) };
}

/** Splits `code` out of a paragraph, the only markup the section carries. */
export function inlineParts(text: string): { text: string; code: boolean }[] {
  return text
    .split(/(`[^`]+`)/g)
    .filter(Boolean)
    .map((part) => (part.startsWith('`') ? { text: part.slice(1, -1), code: true } : { text: part, code: false }));
}
