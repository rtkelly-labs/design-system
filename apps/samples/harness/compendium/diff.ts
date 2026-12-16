import type { ColourKey, ElementRecord, ElementStyle } from './inventory.ts';

/**
 * Root-and-candidate comparison of two element inventories.
 *
 * The root is the reference (main, or the commit a change branched from); a
 * candidate is only ever compared with the root, never with another candidate.
 * The comparison is pure and deterministic: the same two inventories always
 * give the same changes in the same order, and an inventory compared with
 * itself gives none.
 *
 * How large a change is: the share of the viewport it touches, measured on a
 * grid so overlapping elements are counted once.
 * - restyled ground, text colour, weight, case or size: the element's whole box;
 * - restyled border or shadow only: a band around the box (the frame), not its inside;
 * - resized: only the strip that grew or shrank, so a container that got 16px
 *   taller counts 16px, not its whole area;
 * - added or removed: the whole box;
 * - moved only, or resized only because something inside it changed: nothing
 *   (reflow is a consequence, not a change; the change inside is counted).
 * Shadows are compared as drawn: a transparent or zero-size layer is no shadow.
 * Bands are the design system's own `deltaSignificance` defaults.
 */

export type ChangeKind = 'restyled' | 'resized' | 'moved' | 'added' | 'removed';

/**
 * Why a colour changed, from the token roles on each side:
 * - `value`: the same token now renders a different colour (a theme change);
 * - `switch`: the element uses a different token (a component change);
 * - `off-token`: either side is a solid colour no token produces;
 * - `derived`: either side is a translucent mix that matches no token.
 */
export type ColourCause = 'value' | 'switch' | 'off-token' | 'derived';

export interface PropChange {
  prop: keyof ElementStyle | 'size';
  before: string;
  after: string;
  /** For a colour drawn on both sides, with roles recorded: why it changed. */
  cause?: ColourCause;
  /** The token the change is attributed to: the shared one for `value`, `from → to` for `switch`. */
  token?: string;
}

export interface ElementChange {
  path: string;
  label: string;
  /** The nearest `data-slot` (self or ancestor), empty outside any. */
  slot: string;
  kind: ChangeKind;
  props: PropChange[];
  /** Box on the root (absent when added). */
  root?: ElementRecord['r'];
  /** Box on the candidate (absent when removed). */
  candidate?: ElementRecord['r'];
  /** Grid cells this change alone touches; the ranking key within a plate. */
  cells: number;
}

export interface ChangeGroup {
  kind: ChangeKind;
  prop: PropChange['prop'] | null;
  before: string;
  after: string;
  cause?: ColourCause;
  token?: string;
  count: number;
  /** Indexes into the plate's `changes`. */
  members: number[];
}

export type Significance = 'noise' | 'notable' | 'major';

export interface PlateComparison {
  /** Share of the viewport changed, 0..1. */
  share: number;
  significance: Significance;
  counts: Record<ChangeKind, number>;
  changes: ElementChange[];
  groups: ChangeGroup[];
}

/** `DEFAULT_SIGNIFICANCE` in the design system's DeltaValue. */
export const BANDS = { noise: 0.02, major: 0.1 } as const;
export const CELL_PX = 8;
const FRAME_PX = 6;
const SLACK_PX = 1;

const STYLE_KEYS: ReadonlyArray<keyof ElementStyle> = ['bw', 'bc', 'sh', 'bg', 'fg', 'fw', 'tt', 'fs'];
const BODY_KEYS = new Set<keyof ElementStyle>(['bg', 'fg', 'fw', 'tt', 'fs']);

export const PROP_LABEL: Record<PropChange['prop'], string> = {
  bw: 'border width',
  bc: 'border colour',
  sh: 'shadow',
  bg: 'background',
  fg: 'text colour',
  fw: 'font weight',
  tt: 'case',
  fs: 'font size',
  size: 'size',
};

export function significance(share: number): Significance {
  return share < BANDS.noise ? 'noise' : share < BANDS.major ? 'notable' : 'major';
}

type Rect = ElementRecord['r'];
type Grid = { cols: number; rows: number };

function cellsOf(rects: readonly Rect[], grid: Grid): Set<number> {
  const out = new Set<number>();
  for (const [x, y, w, h] of rects) {
    if (w <= 0 || h <= 0) continue;
    const c0 = Math.max(0, Math.floor(x / CELL_PX));
    const r0 = Math.max(0, Math.floor(y / CELL_PX));
    const c1 = Math.min(grid.cols - 1, Math.floor((x + w - 1) / CELL_PX));
    const r1 = Math.min(grid.rows - 1, Math.floor((y + h - 1) / CELL_PX));
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) out.add(r * grid.cols + c);
  }
  return out;
}

/** A rectangle's frame: four bands FRAME_PX deep (the whole box when it is small). */
function frame([x, y, w, h]: Rect): Rect[] {
  if (w <= FRAME_PX * 2 || h <= FRAME_PX * 2) return [[x, y, w, h]];
  return [
    [x, y, w, FRAME_PX],
    [x, y + h - FRAME_PX, w, FRAME_PX],
    [x, y, FRAME_PX, h],
    [x + w - FRAME_PX, y, FRAME_PX, h],
  ];
}

/**
 * The strips by which `b` differs from `a`, both anchored at `b`'s position.
 * Each strip spans the box that owns it (the taller for the bottom strip, the
 * wider for the right), so a box that shrinks both ways keeps its lost corner.
 */
export function growth(a: Rect, b: Rect): Rect[] {
  const [x, y, w, h] = b;
  const out: Rect[] = [];
  const dw = w - a[2];
  const dh = h - a[3];
  if (Math.abs(dh) > SLACK_PX) out.push([x, y + Math.min(h, a[3]), dh > 0 ? w : a[2], Math.abs(dh)]);
  if (Math.abs(dw) > SLACK_PX) out.push([x + Math.min(w, a[2]), y, Math.abs(dw), dw > 0 ? h : a[3]]);
  return out;
}

/** The colours of a drawn shadow's layers, in order. */
const shadowColours = (sh: string): string =>
  (sh.match(/(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-f]{3,8}\b/gi) ?? []).join(' ');

/** Border colours as four sides; a single colour stands for every side. */
const sides = (bc: string): string[] => (bc.includes(' | ') ? bc.split(' | ') : [bc, bc, bc, bc]);

/** Size changes, and the style changes that reflow text, can resize what holds them; colour cannot. */
const REFLOWS = new Set<string>(['size', 'bw', 'fw', 'tt', 'fs']);

function footprint(change: Omit<ElementChange, 'cells'>): Rect[] {
  const box = change.candidate ?? change.root!;
  switch (change.kind) {
    case 'added':
    case 'removed':
      return [box];
    case 'moved':
      return [];
    case 'resized':
      return growth(change.root!, change.candidate!);
    case 'restyled': {
      const body = change.props.some((p) => p.prop !== 'size' && BODY_KEYS.has(p.prop));
      const rects = body ? [box] : frame(box);
      return change.props.some((p) => p.prop === 'size') ? [...rects, ...growth(change.root!, change.candidate!)] : rects;
    }
  }
}

/** A shadow as drawn: layers that paint nothing (transparent, or no offset, blur or spread) dropped. */
export function drawnShadow(sh: string): string {
  if (!sh || sh === 'none') return '';
  const layers = sh.split(/,(?![^(]*\))/).map((l) => l.trim()).filter((layer) => {
    const colour = layer.match(/(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-f]{3,8}\b|transparent/i)?.[0] ?? '';
    // Only a fourth component is an alpha: rgb(0, 0, 0) is opaque black.
    const alphaZero = colour.split(',').length === 4 && /,\s*0(?:\.0+)?\s*\)$/.test(colour);
    if (/^transparent$/i.test(colour) || alphaZero || /\/\s*0%?\s*\)$/.test(colour)) return false;
    const lengths = layer.replace(colour, ' ').match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
    return lengths.some((n) => n !== 0);
  });
  return layers.join(', ');
}

// A token change is one cause however many values it shows as: group by token, not by colour.
const groupKey = (c: ElementChange, p: PropChange | null) =>
  p?.cause === 'value' || p?.cause === 'switch'
    ? `${c.kind}\u0000${p.prop}\u0000${p.cause}\u0000${p.token}`
    : `${c.kind}\u0000${p?.prop ?? ''}\u0000${p?.before ?? ''}\u0000${p?.after ?? ''}`;

const COLOUR_PROPS = new Set<string>(['bc', 'bg', 'fg', 'sh']);

/** Why a colour changed, when both sides drew it and recorded roles; undefined otherwise. */
/** The token families that name each colour property best: text by `text-*`, borders by `border-*`. */
const PREFERRED: Record<string, readonly string[]> = {
  fg: ['text-', 'intent-', 'accent-'],
  bc: ['border-', 'intent-', 'accent-'],
  bg: ['surface-', 'status-ground-', 'intent-', 'accent-'],
  sh: ['accent-', 'intent-'],
};
/** Roles reordered so the ones that suit the property come first; the rest keep their order. */
function byPreference(roles: readonly string[], prop: string): string[] {
  const order = PREFERRED[prop] ?? [];
  const rank = (r: string) => {
    const i = order.findIndex((p) => r.startsWith(p));
    return i === -1 ? order.length : i;
  };
  return [...roles].sort((a, b) => rank(a) - rank(b));
}

export function colourCause(before: readonly string[] | undefined, after: readonly string[] | undefined, prop = ''): Pick<PropChange, 'cause' | 'token'> | undefined {
  if (!before || !after) return undefined;
  before = byPreference(before, prop);
  after = byPreference(after, prop);
  if (before.length === 0 || after.length === 0) return { cause: 'off-token' };
  if (before[0] === '~derived' || after[0] === '~derived') return { cause: 'derived' };
  const shared = before.find((r) => after.includes(r));
  if (shared) return { cause: 'value', token: shared };
  // Several tokens share a colour: name the switch by a pair from one family
  // (intent-danger → intent-success), not whichever role sorts first.
  const family = (r: string) => r.replace(/-[^-]+$/, '');
  const pair = before.flatMap((b) => after.filter((a) => family(a) === family(b) && !a.startsWith('palette-')).map((a) => [b, a] as const)).find(([b]) => b.startsWith('intent-'))
    ?? before.flatMap((b) => after.filter((a) => family(a) === family(b) && !a.startsWith('palette-')).map((a) => [b, a] as const))[0];
  return { cause: 'switch', token: pair ? `${pair[0]} → ${pair[1]}` : `${before[0]} → ${after[0]}` };
}

/**
 * Compare a candidate inventory with the root. `viewport` bounds the grid; a
 * full-page plate passes its document size.
 */
export function compareInventories(
  root: readonly ElementRecord[],
  candidate: readonly ElementRecord[],
  viewport: { width: number; height: number },
): PlateComparison {
  const grid: Grid = { cols: Math.ceil(viewport.width / CELL_PX), rows: Math.ceil(viewport.height / CELL_PX) };
  const byPath = new Map(candidate.map((e) => [e.p, e]));
  const seen = new Set<string>();
  const raw: Array<Omit<ElementChange, 'cells'>> = [];

  for (const a of root) {
    const b = byPath.get(a.p);
    if (!b) {
      raw.push({ path: a.p, label: a.l, slot: a.c ?? '', kind: 'removed', props: [], root: a.r });
      continue;
    }
    seen.add(a.p);
    const props: PropChange[] = [];
    for (const k of STYLE_KEYS) {
      const before = k === 'sh' ? drawnShadow(a.s[k]) : a.s[k];
      const after = k === 'sh' ? drawnShadow(b.s[k]) : b.s[k];
      if (before === after) continue;
      const change: PropChange = { prop: k, before: before || 'none', after: after || 'none' };
      // A colour drawn on both sides: say which token changed, or that none applies.
      if (COLOUR_PROPS.has(k) && before && after) {
        if (k === 'sh') {
          // Offset, blur or spread alone is a restyle of the shadow, not a token change.
          if (shadowColours(before) !== shadowColours(after)) Object.assign(change, colourCause(a.t?.sh, b.t?.sh, k));
        } else if (k === 'bc' && (a.ts || b.ts)) {
          // Sides drawn in different colours: attribute the first side that changed.
          const sa = sides(before);
          const sb = sides(after);
          const i = sa.findIndex((c, j) => c !== sb[j] && c !== '-' && sb[j] !== '-');
          if (i !== -1) Object.assign(change, colourCause(a.ts?.[i] ?? a.t?.bc, b.ts?.[i] ?? b.t?.bc, k));
        } else Object.assign(change, colourCause(a.t?.[k as ColourKey], b.t?.[k as ColourKey], k));
      }
      props.push(change);
    }
    const resized = Math.abs(a.r[2] - b.r[2]) > SLACK_PX || Math.abs(a.r[3] - b.r[3]) > SLACK_PX;
    const moved = Math.abs(a.r[0] - b.r[0]) > SLACK_PX || Math.abs(a.r[1] - b.r[1]) > SLACK_PX;
    if (resized) props.push({ prop: 'size', before: `${a.r[2]}×${a.r[3]}`, after: `${b.r[2]}×${b.r[3]}` });
    const kind: ChangeKind | null = props.some((p) => p.prop !== 'size') ? 'restyled' : resized ? 'resized' : moved ? 'moved' : null;
    if (kind) raw.push({ path: a.p, label: b.l, slot: b.c ?? '', kind, props, root: a.r, candidate: b.r });
  }
  for (const b of candidate) if (!seen.has(b.p)) raw.push({ path: b.p, label: b.l, slot: b.c ?? '', kind: 'added', props: [], candidate: b.r });

  // A container that only resized because something inside it changed size is reflow.
  // A change inside that cannot move layout (a colour) leaves the resize its own.
  const changedPaths = raw
    .filter((c) => c.kind === 'resized' || c.kind === 'added' || c.kind === 'removed' || (c.kind === 'restyled' && c.props.some((p) => REFLOWS.has(p.prop))))
    .map((c) => c.path)
    .sort();
  const hasChangedInside = (p: string) => {
    const prefix = `${p}>`;
    let lo = 0;
    let hi = changedPaths.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (changedPaths[mid]! < prefix) lo = mid + 1;
      else hi = mid;
    }
    return lo < changedPaths.length && changedPaths[lo]!.startsWith(prefix);
  };
  for (const c of raw) if (c.kind === 'resized' && hasChangedInside(c.path)) c.kind = 'moved';

  const all = new Set<number>();
  const changes: ElementChange[] = raw.map((c) => {
    const cells = cellsOf(footprint(c), grid);
    for (const i of cells) all.add(i);
    return { ...c, cells: cells.size };
  });
  // Largest first; path breaks ties so the order never depends on capture order.
  changes.sort((x, y) => y.cells - x.cells || (x.path < y.path ? -1 : x.path > y.path ? 1 : 0));

  const groups = new Map<string, ChangeGroup>();
  changes.forEach((c, i) => {
    const props = c.props.length ? c.props : [null];
    for (const p of props) {
      const k = groupKey(c, p);
      const g: ChangeGroup = groups.get(k) ?? { kind: c.kind, prop: p?.prop ?? null, before: p?.before ?? '', after: p?.after ?? '', count: 0, members: [] };
      if (p?.cause && !g.cause) {
        g.cause = p.cause;
        if (p.token) g.token = p.token;
      }
      g.count += 1;
      g.members.push(i);
      groups.set(k, g);
    }
  });
  const cellsOfGroup = (g: ChangeGroup) => g.members.reduce((n, i) => n + changes[i]!.cells, 0);
  const sortedGroups = [...groups.values()].sort(
    (x, y) => cellsOfGroup(y) - cellsOfGroup(x) || y.count - x.count || (groupKeyOf(x) < groupKeyOf(y) ? -1 : 1),
  );

  const counts: Record<ChangeKind, number> = { restyled: 0, resized: 0, moved: 0, added: 0, removed: 0 };
  for (const c of changes) counts[c.kind] += 1;
  const share = all.size / (grid.cols * grid.rows);
  return { share, significance: significance(share), counts, changes, groups: sortedGroups };
}

function groupKeyOf(g: ChangeGroup): string {
  return `${g.kind}\u0000${g.prop ?? ''}\u0000${g.cause ?? ''}\u0000${g.token ?? ''}\u0000${g.before}\u0000${g.after}`;
}
