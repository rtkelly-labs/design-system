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
/** How much of a window stays on the desktop, so there is always a title bar to take hold of. */
export const REACH = { x: 96, y: 40 };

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
  const columns = Math.ceil(Math.sqrt(shown.length));
  const rows = Math.ceil(shown.length / columns);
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

/** `?open=` names the windows from back to front. */
export function writeOpen(windows: readonly DesktopWindow[]): string {
  return [...windows].sort((a, b) => a.z - b.z).map((w) => w.id).join('.');
}

/** The windows a link opens. Names it does not know are skipped; `null` is a link that says nothing. */
export function readOpen(value: string | null, known: readonly string[]): readonly DesktopWindow[] | null {
  if (value === null) return null;
  return openAll(value.split('.').filter((id) => known.includes(id)));
}

export function openAll(ids: readonly string[]): readonly DesktopWindow[] {
  return ids.reduce<readonly DesktopWindow[]>((windows, id) => reduceWindows(windows, { type: 'open', id }), []);
}
