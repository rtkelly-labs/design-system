/**
 * Shapes: a page with its content taken out, and the structure that is left.
 *
 * `data-render="shape"` on any ancestor switches a subtree into shape mode. Every element marked
 * `data-shape="<kind>"` then draws as a placeholder box of a fixed size for its kind, whatever
 * content it was given, so two renders of one page with different content lay out identically.
 * That is what makes a screenshot of a page stable against copy, and what lets a page's structure
 * be read as data rather than as pixels. The decision is
 * [`docs/adr/0008-application-shapes.md`](../../docs/adr/0008-application-shapes.md).
 *
 * The mode is CSS, through the generated `shape:` variant in `theme.css`, not React context: most
 * components here are server components, which cannot read context, and a variant reaches a
 * consumer's own markup as well as this package's. The styling stays on the element, as utilities,
 * like every other variant in the system.
 *
 * Three things live here, and none of them touches React:
 *
 * - {@link shapeClass}: the utilities that draw one kind of placeholder. A component puts them on
 *   the element that holds its content, beside `data-shape`.
 * - {@link captureShape}: walk a rendered subtree and return its tree of `data-slot`s and
 *   `data-shape`s, with each one's box when the DOM has layout.
 * - {@link formatShape}: that tree as indented text — an *outline*, the form an agent reads and
 *   writes and a reviewer diffs.
 */

/**
 * What a placeholder stands in for. Each is a fixed size, measured in the element's own type so a
 * `title` in a display face is wider than a `label` in mono, but never measured from the content.
 *
 * - `label`: a short run of text — a nav entry, a badge, a field label. `10ch`.
 * - `title`: a heading's text. `14ch`.
 * - `phrase`: a sentence-length run on one line — a subtitle, a stat's detail. `28ch`.
 * - `figure`: a number or a short code — a stat's value, a delta. `5ch`.
 * - `line`: a block of prose, as one line the full width of its container.
 *
 * Every kind but `cell` is also one line tall, in its own line-height (`1lh`), so an empty element
 * draws the same box as a full one.
 * - `cell`: a table cell. The cell keeps its box and draws a bar inside its padding; the table
 *   lays out with fixed columns, so widths come from the column count rather than the content.
 */
export const SHAPE_KINDS = ['label', 'title', 'phrase', 'figure', 'line', 'cell'] as const;

/** One of {@link SHAPE_KINDS}. */
export type ShapeKind = (typeof SHAPE_KINDS)[number];

/*
 * Every placeholder: the content is still in the DOM — it is what a screen reader and a test read —
 * but it paints nothing. Text goes transparent and child elements go invisible, which keeps their
 * line box (one line, because nothing wraps) without letting their width through.
 *
 * The transparency is `!important` because some content is coloured by an inline style rather than
 * a class — `Badge` takes its accent at runtime — and an inline colour beats any utility. Found by
 * the visual suite's shape test, where every badge still read out in the shape of the page.
 */
const HIDE = 'shape:text-transparent! shape:select-none shape:[&>*]:invisible shape:bg-surface-sunken';
/*
 * A box with a hard edge, like `Skeleton`. An outline rather than a border, because a border would
 * add to the box and move everything after it: shape mode changes what is drawn, not where.
 */
const EDGE = 'shape:outline shape:-outline-offset-1 shape:outline-edge-subtle';
const ONE_LINE = 'shape:overflow-hidden shape:whitespace-nowrap';
/*
 * One line of the element's own type, tall whatever it holds: an empty element would otherwise
 * collapse to nothing, and a taller child would stretch it. `box-content`, so the line is the
 * content box and an element's own padding and border (`Badge` has both) still sit around it
 * rather than squeezing it. Table cells are not given it: a row's height is the table's to set.
 */
const ONE_LINE_TALL = 'shape:box-content shape:h-lh';
const INLINE = `shape:inline-block shape:max-w-full shape:align-bottom ${ONE_LINE_TALL} ${ONE_LINE}`;

/*
 * Written out in full, one literal per kind: Tailwind finds utilities by scanning source for them,
 * so a class assembled at runtime from parts would never be generated.
 */
const CLASSES: Record<ShapeKind, string> = {
  label: `${HIDE} ${EDGE} ${INLINE} shape:w-[10ch]`,
  title: `${HIDE} ${EDGE} ${INLINE} shape:w-[14ch]`,
  phrase: `${HIDE} ${EDGE} ${INLINE} shape:w-[28ch]`,
  figure: `${HIDE} ${EDGE} ${INLINE} shape:w-[5ch]`,
  line: `${HIDE} ${EDGE} shape:block shape:w-auto ${ONE_LINE_TALL} ${ONE_LINE}`,
  cell: `${HIDE} shape:bg-clip-content ${ONE_LINE}`,
};

/**
 * The utilities that draw a placeholder of one kind in shape mode, and do nothing outside it. Put
 * them on the element that holds the content, with `data-shape` set to the same kind:
 *
 * ```tsx
 * <span data-shape="label" className={cn('font-mono text-xs', shapeClass('label'))}>{name}</span>
 * ```
 */
export function shapeClass(kind: ShapeKind): string {
  return CLASSES[kind];
}

/** A box, in CSS pixels, relative to the root that was captured. Rounded to whole pixels. */
export interface ShapeBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * One node of a captured shape: an element that carries a `data-slot`, a `data-shape`, or both.
 * Elements that carry neither are not nodes; their descendants are hoisted to the nearest one.
 */
export interface ShapeNode {
  /** The element's `data-slot`, or `null` for a placeholder that is not itself a component part. */
  slot: string | null;
  /** The element's `data-shape`, or `null`. A node with a shape has no children: it is content. */
  shape: ShapeKind | null;
  /** Where the element is, relative to the captured root. `null` when geometry was not taken. */
  box: ShapeBox | null;
  children: ShapeNode[];
}

export interface CaptureShapeOptions {
  /**
   * Measure each node and skip elements that are not rendered. Default `true`. Pass `false` where
   * there is no layout — jsdom reports every box as zero and every element as unrendered — to get
   * the structure alone.
   */
  geometry?: boolean;
}

const isKind = (value: string | null): value is ShapeKind => SHAPE_KINDS.includes(value as ShapeKind);

/**
 * The shape of a rendered subtree: its tree of `data-slot`s and `data-shape`s. The root is always a
 * node, slotted or not.
 *
 * With geometry, an element that renders no box (`display: none`, or a closed drawer) is left out
 * with everything inside it, so the shape is what is on the screen rather than what is in the DOM.
 * `display: contents` is passed through, since its children do render.
 */
export function captureShape(root: Element, { geometry = true }: CaptureShapeOptions = {}): ShapeNode {
  const origin = geometry ? root.getBoundingClientRect() : null;

  const boxOf = (element: Element): ShapeBox | null => {
    if (!origin) return null;
    const rect = element.getBoundingClientRect();
    return {
      x: Math.round(rect.left - origin.left),
      y: Math.round(rect.top - origin.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  };

  const rendered = (element: Element): boolean => {
    if (!geometry || element.getClientRects().length > 0) return true;
    const view = element.ownerDocument.defaultView;
    return view?.getComputedStyle(element).display === 'contents';
  };

  const nodeOf = (element: Element, children: ShapeNode[]): ShapeNode => {
    const kind = element.getAttribute('data-shape');
    const shape = isKind(kind) ? kind : null;
    return { slot: element.getAttribute('data-slot'), shape, box: boxOf(element), children: shape ? [] : children };
  };

  const visit = (element: Element): ShapeNode[] => {
    if (!rendered(element)) return [];
    const children = [...element.children].flatMap(visit);
    if (!element.hasAttribute('data-slot') && !isKind(element.getAttribute('data-shape'))) return children;
    return [nodeOf(element, children)];
  };

  return nodeOf(root, [...root.children].flatMap(visit));
}

export interface FormatShapeOptions {
  /**
   * Append each node's box as `@x,y wxh`. Default `false`. Without it, consecutive siblings with
   * the same outline are written once with a count — `table-row ×10` — which is the form to read,
   * write and compare structure in. With it, every node is written out, because no two boxes match.
   */
  geometry?: boolean;
}

const labelOf = (node: ShapeNode) =>
  [node.slot ?? '', node.shape ? `[${node.shape}]` : ''].filter(Boolean).join(' ') || '(root)';

/**
 * A captured shape as indented text, two spaces a level:
 *
 * ```text
 * stat-card
 *   statcard-header
 *     statcard-label [label]
 *   statcard-value-row
 *     statcard-value [figure]
 * ```
 */
export function formatShape(node: ShapeNode, { geometry = false }: FormatShapeOptions = {}): string {
  // Each subtree is formatted exactly once and its lines reused for both the comparison and the
  // output: formatting a child again to write it out doubled the work at every level, which is
  // exponential in depth.
  const lines = (n: ShapeNode, depth: number): string[] => {
    const box = geometry && n.box ? ` @${n.box.x},${n.box.y} ${n.box.width}x${n.box.height}` : '';
    return [`${'  '.repeat(depth)}${labelOf(n)}${box}`, ...block(n.children, depth + 1)];
  };

  const block = (children: ShapeNode[], depth: number): string[] => {
    const formatted = children.map((child) => lines(child, depth));
    if (geometry) return formatted.flat();
    const keys = formatted.map((child) => child.join('\n'));
    const out: string[] = [];
    let i = 0;
    while (i < formatted.length) {
      let run = 1;
      while (i + run < formatted.length && keys[i + run] === keys[i]) run += 1;
      const [head, ...rest] = formatted[i]!;
      // Without geometry a head line has no box, so the count goes at its end.
      out.push(run > 1 ? `${head} ×${run}` : head!, ...rest);
      i += run;
    }
    return out;
  };

  return lines(node, 0).join('\n');
}
