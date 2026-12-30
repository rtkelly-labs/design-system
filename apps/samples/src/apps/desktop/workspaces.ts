import { GAP, change, drawnRect, frontWindow, reduceWindows } from './windows.ts';
import type { Area, DesktopWindow, Rect, WindowAction } from './windows.ts';

/**
 * Which windows are together, and whether they are tiled: plain data over the
 * windows of `windows.ts`, in one reducer. A window is in one workspace, and
 * only the workspace somebody is at is drawn.
 */

export interface Workspace {
  /** Its windows, in the order their tiles go. */
  ids: readonly string[];
  /** How much of the width the first tile has, from 0 to 1. `null` is a workspace whose windows float. */
  split: number | null;
}

export interface Desktop {
  windows: readonly DesktopWindow[];
  workspaces: readonly Workspace[];
  /** The one being looked at, counted from 0. */
  at: number;
}

export type DesktopAction =
  | WindowAction
  | { type: 'show-desktop' | 'tile' }
  /** Lets go of the tiles. Each window goes back to its own place, or with the size of the desktop stays where its tile was. */
  | { type: 'float'; area?: Area }
  | { type: 'split'; by: number }
  | { type: 'swap'; id: string; with: string }
  | { type: 'go'; to: number }
  /** Takes a window to a workspace, and goes with it. */
  | { type: 'send'; id: string; to: number };

export type Direction = 'left' | 'right' | 'up' | 'down';

export const WORKSPACES = 4;
const HALF = 0.5;
const NARROWEST = 0.2;
/** Past this many, each window split off would be half as large as the last, so they share the desktop evenly. */
const MOST_SPLIT = 4;

const empty: Workspace = { ids: [], split: null };

export function startWith(windows: readonly DesktopWindow[]): Desktop {
  return { windows, at: 0, workspaces: Array.from({ length: WORKSPACES }, (_, i) => (i === 0 ? { ...empty, ids: windows.map((w) => w.id) } : empty)) };
}

export const workspaceOf = ({ workspaces }: Desktop, id: string) => workspaces.findIndex((one) => one.ids.includes(id));
export const isTiled = ({ workspaces, at }: Desktop) => workspaces[at]!.split !== null;

/** The windows of the workspace somebody is at, in its order. */
export const windowsHere = ({ windows, workspaces, at }: Desktop): readonly DesktopWindow[] =>
  workspaces[at]!.ids.flatMap((id) => windows.find((w) => w.id === id) ?? []);

const edit = (desktop: Desktop, at: number, next: Partial<Workspace>): Desktop => ({
  ...desktop,
  workspaces: desktop.workspaces.map((one, i) => (i === at ? { ...one, ...next } : one)),
});

const without = (desktop: Desktop, id: string): Desktop => ({
  ...desktop,
  workspaces: desktop.workspaces.map((one) => (one.ids.includes(id) ? { ...one, ids: one.ids.filter((other) => other !== id) } : one)),
});

export function reduceDesktop(desktop: Desktop, action: DesktopAction): Desktop {
  const { windows, workspaces, at } = desktop;
  const here = workspaces[at]!;
  switch (action.type) {
    case 'open': {
      const next = { ...desktop, windows: reduceWindows(windows, action) };
      const there = workspaceOf(desktop, action.id);
      return there === -1 ? edit(next, at, { ids: [...here.ids, action.id] }) : { ...next, at: there };
    }
    case 'close':
      return without({ ...desktop, windows: reduceWindows(windows, action) }, action.id);
    case 'show-desktop':
      return { ...desktop, windows: here.ids.reduce((all, id) => change(all, id, { minimised: true }), windows) };
    case 'tile':
      return edit({ ...desktop, windows: here.ids.reduce((all, id) => change(all, id, { snap: null }), windows) }, at, { split: HALF });
    case 'float':
      return edit({ ...desktop, windows: (action.area ? asPlaced(desktop, action.area) : []).reduce((all, w) => change(all, w.id, w), windows) }, at, { split: null });
    case 'split':
      return here.split === null ? desktop : edit(desktop, at, { split: Math.min(1 - NARROWEST, Math.max(NARROWEST, here.split + action.by)) });
    case 'swap':
      return edit(desktop, at, { ids: here.ids.map((id) => (id === action.id ? action.with : id === action.with ? action.id : id)) });
    case 'go':
      return workspaces[action.to] ? { ...desktop, at: action.to } : desktop;
    case 'send': {
      const to = workspaces[action.to];
      if (!to || to.ids.includes(action.id)) return desktop;
      return edit({ ...without(desktop, action.id), windows: reduceWindows(windows, { type: 'raise', id: action.id }), at: action.to }, action.to, { ids: [...to.ids, action.id] });
    }
    default:
      return { ...desktop, windows: reduceWindows(windows, action) };
  }
}

/**
 * Where each tile goes, as parts of the desktop from 0 to 1, so that they fit
 * a browser of any size. Each window takes half of what the last one left, by
 * turns across and down.
 */
export function layout(count: number, split: number): readonly Rect[] {
  if (count > MOST_SPLIT) return grid(count);
  let rest: Rect = { x: 0, y: 0, width: 1, height: 1 };
  return Array.from({ length: count }, (_, i) => {
    const { x, y, width, height } = rest;
    if (i === count - 1) return rest;
    if (i % 2 === 1) {
      rest = { x, y: y + height / 2, width, height: height / 2 };
      return { x, y, width, height: height / 2 };
    }
    const first = width * (i === 0 ? split : HALF);
    rest = { x: x + first, y, width: width - first, height };
    return { x, y, width: first, height };
  });
}

function grid(count: number): readonly Rect[] {
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    // The last row may be short: its windows share the whole width.
    const width = 1 / Math.min(columns, count - row * columns);
    return { x: (i % columns) * width, y: row / rows, width, height: 1 / rows };
  });
}

/** The tile of each window that has one. None, in a workspace whose windows float. */
export function tilesOf(desktop: Desktop): ReadonlyMap<string, Rect> {
  const { split } = desktop.workspaces[desktop.at]!;
  const shown = windowsHere(desktop).filter((w) => !w.minimised);
  const places = split === null ? [] : layout(shown.length, split);
  return new Map(places.map((place, i) => [shown[i]!.id, place]));
}

/** The windows here with a tile's place as their own. */
export function asPlaced(desktop: Desktop, area: Area): readonly DesktopWindow[] {
  const tiles = tilesOf(desktop);
  const [across, down] = [area.width - GAP, area.height - GAP];
  return windowsHere(desktop).map((w) => {
    const tile = tiles.get(w.id);
    return tile ? { ...w, rect: { x: GAP + tile.x * across, y: GAP + tile.y * down, width: tile.width * across - GAP, height: tile.height * down - GAP } } : w;
  });
}

/** `asPlaced` for a style, which follows the browser's size by itself. */
export const tileStyle = ({ x, y, width, height }: Rect) => ({
  '--x': `calc(${GAP}px + ${x} * (100% - ${GAP}px))`,
  '--y': `calc(${GAP}px + ${y} * (100% - ${GAP}px))`,
  '--w': `calc(${width} * (100% - ${GAP}px) - ${GAP}px)`,
  '--h': `calc(${height} * (100% - ${GAP}px) - ${GAP}px)`,
});

/** The nearest window that way from the front one, or `undefined` at the edge. */
export function neighbour(desktop: Desktop, area: Area, way: Direction): DesktopWindow | undefined {
  const shown = asPlaced(desktop, area).filter((w) => !w.minimised);
  const front = frontWindow(shown);
  if (!front) return undefined;
  const centre = (w: DesktopWindow) => {
    const { x, y, width, height } = drawnRect(w, area);
    return [x + width / 2, y + height / 2] as const;
  };
  const [fromX, fromY] = centre(front);
  const near = shown.flatMap((w) => {
    const [x, y] = centre(w);
    const [dx, dy] = [x - fromX, y - fromY];
    const [along, aside] = way === 'left' ? [-dx, dy] : way === 'right' ? [dx, dy] : way === 'up' ? [-dy, dx] : [dy, dx];
    // What is mostly to the side is that way's neighbour, unless it is all there is.
    return along > 1 ? [{ w, far: along + 2 * Math.abs(aside) }] : [];
  });
  return near.sort((a, b) => a.far - b.far)[0]?.w;
}

/**
 * `?workspaces=` is the one to be at, and then each one's windows after how it
 * is laid out, 0 for floating or the first tile's part of a hundred:
 * `1.50_editor_inbox.0_kanban.0.0`. `null` when there is nothing to say.
 */
export function writeWorkspaces({ workspaces, at }: Desktop): string | null {
  if (at === 0 && workspaces.every((one, i) => one.split === null && (i === 0 || one.ids.length === 0))) return null;
  return [at + 1, ...workspaces.map(({ ids, split }) => [Math.round((split ?? 0) * 100), ...ids].join('_'))].join('.');
}

/** The windows of a link in their workspaces. One the link does not place is in the first. */
export function readWorkspaces(value: string | null, windows: readonly DesktopWindow[]): Desktop {
  const start = startWith(windows);
  if (!value) return start;
  const [at, ...parts] = value.split('.');
  const placed = parts.slice(0, WORKSPACES).reduce((desktop, part, i) => {
    const [split, ...ids] = part.split('_');
    const known = [...new Set(ids)].filter((id) => windows.some((w) => w.id === id));
    const next = known.reduce(without, desktop);
    const percent = /^\d{1,2}$/.test(split!) ? Number(split) / 100 : 0;
    return edit(next, i, {
      ids: [...known, ...next.workspaces[i]!.ids],
      split: percent ? Math.min(1 - NARROWEST, Math.max(NARROWEST, percent)) : null,
    });
  }, start);
  return reduceDesktop(placed, { type: 'go', to: Number(at) - 1 });
}
