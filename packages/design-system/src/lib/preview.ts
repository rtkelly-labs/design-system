/**
 * What a component's preview file holds: a line saying what it is for, and a small drawing of it.
 *
 * Every component has one beside it, `Badge.preview.ts` for `Badge.tsx`. The documentation site's
 * catalogue is made of them. They hold data only, so Node reads them without a build, and nothing in
 * the package's entry point reaches one.
 *
 * The summary is one sentence of plain words: what it is, or when to reach for it. How it is built belongs
 * in the component's JSDoc. The drawing is the shape that tells it from its neighbours, in a few strokes,
 * and not a render. For a new component, copy a neighbour's, leave `reviewed: ''`, and run
 * `pnpm previews:reviewed <Name>`. When the component's code changes, read what changed, look at the
 * drawing and run it again. Nothing marks them all at once, because nobody has looked at them all.
 */

/** Every kind of mark a drawing has, in the order they are painted: a `box` covers a `tint`. */
export const MARKS = [
  'fill',
  'tint',
  'dashed',
  /** A box with nothing behind it. */
  'frame',
  'box',
  'shade',
  'inkFill',
  'line',
  /** Words, as a thick stroke. */
  'text',
  /** Words that name something. */
  'name',
  'title',
  'icon',
  'accent',
  'accentFill',
  'secondary',
  'secondaryFill',
  'success',
  'successFill',
  'warning',
  'warningFill',
  'danger',
  'dangerFill',
  /** A word on a filled button. */
  'onFill',
] as const;

export type Mark = (typeof MARKS)[number];

/** SVG path data for each kind of mark, on a 104 by 78 grid. */
export type Drawing = Partial<Record<Mark, string>>;

export interface PreviewEntry {
  /** One sentence of plain words: what it is, or when to reach for it. */
  summary: string;
  drawing: Drawing;
}

export interface Preview {
  /**
   * The code this was last checked against. `pnpm previews:reviewed <name>` writes it, and
   * `pnpm check:previews` fails when the component has changed since.
   */
  reviewed: string;
  /** By the name the catalogue shows, the last part of the story's title. Almost always one. */
  entries: Readonly<Record<string, PreviewEntry>>;
}

/** Path data for rectangles. */
export const boxes = (...rects: [x: number, y: number, width: number, height: number][]) =>
  rects.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`).join('');
