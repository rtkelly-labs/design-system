/**
 * Heading slug generation, kept deliberately compatible with `github-slugger`
 * (the slugger behind `rehype-slug`).
 *
 * The docs pipeline generates heading `id`s at build time via `rehype-slug`,
 * but the same ids have to be derivable on the client — the table of contents,
 * the scroll-spy observer, and the copy-link affordance all need to agree on
 * what `#some-heading` refers to. Reimplementing the same rules here means a
 * runtime-built TOC lands on the same anchors as a remark-built one.
 */

/**
 * What github-slugger strips: everything but letters, marks, decimal digits,
 * connectors such as `_`, and `-`. So accented latin and CJK survive, and
 * emoji and symbols do not. Whitespace is left for `slugify`, except the wide
 * spaces and separators github-slugger strips too.
 */
const STRIP = /[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Cs}\s-]|[\u2000-\u200a\u2028\u2029\u202f\u205f]/gu;

/** Slugify a single heading string. Does not deduplicate — see {@link Slugger}. */
export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(STRIP, '')
    .replace(/\s/g, '-');
}

/**
 * Stateful slugger that appends `-1`, `-2`, … to repeated headings, matching
 * `github-slugger`: a number already taken is skipped, so `Example`, `Example`,
 * `Example 1` ends in `example-1-1`. Create one per document; reuse across
 * documents would leak anchors between pages and desynchronise them from the
 * rendered HTML.
 */
export class Slugger {
  private readonly taken = new Set<string>();

  slug(value: string): string {
    const base = slugify(value);
    let anchor = base;
    for (let count = 1; this.taken.has(anchor); count += 1) anchor = `${base}-${count}`;
    this.taken.add(anchor);
    return anchor;
  }

  reset(): void {
    this.taken.clear();
  }
}

/**
 * Extract the plain text of a React child tree so a heading rendered as
 * `<h2>The <code>tvs</code> CLI</h2>` still slugs to `the-tvs-cli`.
 *
 * Only walks strings, numbers, arrays, and elements with `children` in props —
 * anything else (a component that renders text internally) is invisible here,
 * which is why {@link AnchorHeading} also accepts an explicit `id`.
 */
export function childrenToText(node: unknown): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(childrenToText).join('');

  if (typeof node === 'object' && 'props' in node) {
    const props = (node as { props?: { children?: unknown } }).props;
    if (props && 'children' in props) return childrenToText(props.children);
  }

  return '';
}
