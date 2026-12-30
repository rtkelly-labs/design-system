/**
 * What windows are open, where, and in what order: plain data and one reducer,
 * so the rules can be tested without a browser. It knows nothing of the samples.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Area {
  width: number;
  height: number;
}

export type Snap = 'left' | 'right' | 'full';

export interface DesktopWindow {
  id: string;
  rect: Rect;
  /** Filling half the desktop or all of it. `rect` is kept, for when the window is let go. */
  snap: Snap | null;
  minimised: boolean;
  /**
   * Which window is in front: the highest. A number and not the order of the
   * list, because moving an iframe in the document loads its page again.
   */
  z: number;
}

export type WindowAction =
  | { type: 'open' | 'close' | 'raise' | 'minimise'; id: string }
  | { type: 'place'; id: string; rect: Rect }
  | { type: 'snap'; id: string; snap: Snap | null }
  | { type: 'tile'; area: Area }
  | { type: 'show-desktop' };

export const MIN_WIDTH = 360;
export const MIN_HEIGHT = 240;
const SIZE = { width: 840, height: 560 };
const GAP = 12;
/** How much of a window stays on the desktop: on the left its buttons, and enough of its title to take hold of. */
export const REACH = { x: 160, y: 40 };
/** The lowest a tile is worth being: a title bar, and as much again of the page. */
const TILE_HEIGHT = 2 * REACH.y;

const topOf = (windows: readonly DesktopWindow[]) => Math.max(0, ...windows.map((w) => w.z));

const change = (windows: readonly DesktopWindow[], id: string, next: Partial<DesktopWindow>) =>
  windows.map((w) => (w.id === id ? { ...w, ...next } : w));

/** The window in front, or none when every one is minimised. */
export function frontWindow(windows: readonly DesktopWindow[]): DesktopWindow | undefined {
  return windows.filter((w) => !w.minimised).sort((a, b) => b.z - a.z)[0];
}

/** A window opens clear of the icons, each a step down and across from the last. */
function openingRect(count: number): Rect {
  const step = count % 6;
  return { x: 136 + step * 48, y: 24 + step * 40, ...SIZE };
}

export function reduceWindows(windows: readonly DesktopWindow[], action: WindowAction): readonly DesktopWindow[] {
  switch (action.type) {
    case 'open':
      if (windows.some((w) => w.id === action.id)) return reduceWindows(windows, { type: 'raise', id: action.id });
      return [...windows, { id: action.id, rect: openingRect(windows.length), snap: null, minimised: false, z: topOf(windows) + 1 }];
    case 'close':
      return windows.filter((w) => w.id !== action.id);
    case 'raise':
      return change(windows, action.id, { minimised: false, z: topOf(windows) + 1 });
    case 'minimise':
      return change(windows, action.id, { minimised: true });
    case 'show-desktop':
      return windows.map((w) => ({ ...w, minimised: true }));
    case 'place':
      return change(windows, action.id, { rect: action.rect, snap: null });
    case 'snap':
      return change(windows, action.id, { snap: action.snap });
    case 'tile':
      return tile(windows, action.area);
  }
}

function tile(windows: readonly DesktopWindow[], area: Area): readonly DesktopWindow[] {
  const shown = windows.filter((w) => !w.minimised);
  if (shown.length === 0) return windows;
  const square = Math.ceil(shown.length / Math.ceil(Math.sqrt(shown.length)));
  const rows = Math.min(square, Math.floor((area.height - GAP) / (TILE_HEIGHT + GAP)));
  const columns = Math.ceil(shown.length / rows);
  // Too many for a desktop this small: they are left as they are.
  if (rows < 1 || (area.width - GAP) / columns - GAP < REACH.x) return windows;
  const height = (area.height - GAP * (rows + 1)) / rows;
  return windows.map((w) => {
    const at = shown.indexOf(w);
    if (at === -1) return w;
    const row = Math.floor(at / columns);
    // The last row may be short: its windows share the whole width.
    const inRow = Math.min(columns, shown.length - row * columns);
    const width = (area.width - GAP * (inRow + 1)) / inRow;
    return { ...w, snap: null, rect: { x: GAP + (at % columns) * (width + GAP), y: GAP + row * (height + GAP), width, height } };
  });
}

/** The nearest place to `rect` where its title bar can still be reached. */
export function keepReachable(rect: Rect, area: Area): Rect {
  return {
    ...rect,
    x: Math.min(Math.max(rect.x, REACH.x - rect.width), area.width - REACH.x),
    y: Math.max(0, Math.min(rect.y, area.height - REACH.y)),
  };
}

/** Where a window let go at this point snaps: a side for a half, the top for all of it. */
export function snapAt(x: number, y: number, area: Area): Snap | null {
  if (x < GAP) return 'left';
  if (x > area.width - GAP) return 'right';
  return y < GAP / 2 ? 'full' : null;
}

/** Where a window is drawn, which for a snapped one is not its own `rect`. */
export function drawnRect({ rect, snap }: DesktopWindow, area: Area): Rect {
  if (snap === 'full') return { x: 0, y: 0, ...area };
  if (snap) return { x: snap === 'left' ? 0 : area.width / 2, y: 0, width: area.width / 2, height: area.height };
  return { ...rect, x: Math.min(rect.x, area.width - REACH.x), y: Math.min(rect.y, area.height - REACH.y) };
}

export interface Spread {
  id: string;
  /** Where it is seen, made small. */
  frame: Rect;
  /** What takes the window from where it is drawn to its frame. */
  transform: string;
}

/** Room round each window in the overview, and under it for its name. */
const MARGIN = 24;
const NAME = 32;
/** The lowest one is worth being, where fewer rows would make it higher. */
const FRAME_HEIGHT = 40;

/**
 * Every window at once, minimised ones too, side by side and as large as fits.
 * In the order they were opened, so each is where it was the last time.
 */
export function spreadOut(windows: readonly DesktopWindow[], area: Area, allFull = false): readonly Spread[] {
  const square = Math.ceil(windows.length / Math.ceil(Math.sqrt(windows.length * Math.min(1, area.width / area.height))));
  const rows = Math.max(1, Math.min(square, Math.floor((area.height - MARGIN) / (FRAME_HEIGHT + NAME + MARGIN))));
  const columns = Math.ceil(windows.length / rows);
  const width = Math.max(1, (area.width - MARGIN * (columns + 1)) / columns);
  const height = Math.max(1, (area.height - MARGIN * (rows + 1)) / rows - NAME);
  return windows.map((w, index) => {
    const from = drawnRect(allFull ? { ...w, snap: 'full' } : w, area);
    const scale = Math.min(1, width / from.width, height / from.height);
    const frame = {
      width: from.width * scale,
      height: from.height * scale,
      x: MARGIN + (index % columns) * (width + MARGIN) + (width - from.width * scale) / 2,
      y: MARGIN + Math.floor(index / columns) * (height + NAME + MARGIN) + (height - from.height * scale) / 2,
    };
    return { id: w.id, frame, transform: `translate(${frame.x - from.x}px, ${frame.y - from.y}px) scale(${scale})` };
  });
}

const SNAPS: readonly string[] = ['left', 'right', 'full'] satisfies Snap[];

/**
 * `?open=` is the windows from back to front, each its name, where it is, and
 * then how it is shown when that is not its own size:
 * `inbox_136_24_840_560.editor_184_64_840_560_left`. The marks between are ones
 * an address does not escape.
 */
export function writeOpen(windows: readonly DesktopWindow[]): string {
  return [...windows]
    .sort((a, b) => a.z - b.z)
    .map(({ id, rect, snap, minimised }) => [
      id,
      ...[rect.x, rect.y, rect.width, rect.height].map(Math.round),
      ...(snap ? [snap] : []),
      ...(minimised ? ['min'] : []),
    ].join('_'))
    .join('.');
}

/**
 * The windows a link opens; `null` is a link that says nothing. A name alone
 * opens where a new window would, which is the form to write by hand. Names it
 * does not know are skipped, and a place that does not read as one is ignored.
 */
export function readOpen(value: string | null, known: readonly string[]): readonly DesktopWindow[] | null {
  if (value === null) return null;
  return value.split('.').reduce<readonly DesktopWindow[]>((windows, part) => {
    const [id = '', ...rest] = part.split('_');
    if (!known.includes(id) || windows.some((w) => w.id === id)) return windows;
    const place = rest.slice(0, 4);
    const rect = place.length === 4 && place.every((n) => /^-?\d{1,5}$/.test(n)) ? toRect(place.map(Number)) : null;
    return change(reduceWindows(windows, { type: 'open', id }), id, {
      ...(rect && { rect }),
      snap: (rest.find((word) => SNAPS.includes(word)) as Snap | undefined) ?? null,
      minimised: rest.includes('min'),
    });
  }, []);
}

/**
 * A place from a link, with its title bar in reach. Not held to the smallest
 * size a window can be dragged to, because many tiled are smaller. The right
 * and the bottom depend on the desktop, so the window holds those as it draws.
 */
function toRect([x, y, w, h]: number[]): Rect {
  const width = Math.max(REACH.x, w!);
  return { x: Math.max(REACH.x - width, x!), y: Math.max(0, y!), width, height: Math.max(REACH.y, h!) };
}

export function openAll(ids: readonly string[]): readonly DesktopWindow[] {
  return ids.reduce<readonly DesktopWindow[]>((windows, id) => reduceWindows(windows, { type: 'open', id }), []);
}
