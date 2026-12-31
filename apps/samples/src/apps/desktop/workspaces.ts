import { GAP, drawnRect, frontWindow, newWindow } from './windows.ts';
import { isUpright } from './screen.ts';
import type { Screen } from './screen.ts';
import type { Area, DesktopWindow, Rect, Snap } from './windows.ts';

/**
 * Which windows are together, and whether they are tiled: plain data and one
 * reducer. Each window says what workspace it is in, so it is always in one,
 * and only the workspace somebody is at is drawn.
 */

export interface PlacedWindow extends DesktopWindow {
  /** Counted from 0. */
  workspace: number;
  /** Its turn among the tiles there, the lowest first. */
  turn: number;
}

export interface Desktop {
  /** In the order they were opened, whatever is done to them: moving an iframe in the document loads its page again. */
  windows: readonly PlacedWindow[];
  /** Of each workspace, how much of the width its first tile has, from 0 to 1. `null` is one whose windows float. */
  splits: readonly (number | null)[];
  /** The workspace being looked at, counted from 0. */
  at: number;
}

/** What is done to one window by hand. */
export type WindowAction =
  | { type: 'open' | 'close' | 'raise' | 'minimise'; id: string }
  | { type: 'place'; id: string; rect: Rect }
  | { type: 'snap'; id: string; snap: Snap | null };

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

const inReach = (split: number) => Math.min(1 - NARROWEST, Math.max(NARROWEST, split));

export const startWith = (windows: readonly DesktopWindow[]): Desktop => ({
  windows: windows.map((w, turn) => ({ ...w, workspace: 0, turn })),
  splits: Array.from({ length: WORKSPACES }, () => null),
  at: 0,
});

/** The windows of a workspace, or of the one somebody is at, in its order. */
export const windowsIn = ({ windows }: Desktop, workspace: number): readonly PlacedWindow[] =>
  windows.filter((w) => w.workspace === workspace).sort((a, b) => a.turn - b.turn);
export const windowsHere = (desktop: Desktop) => windowsIn(desktop, desktop.at);
export const isTiled = ({ splits, at }: Desktop) => splits[at] !== null;

const last = (windows: readonly PlacedWindow[], key: 'z' | 'turn') => Math.max(0, ...windows.map((w) => w[key])) + 1;

export function reduceDesktop(desktop: Desktop, action: DesktopAction): Desktop {
  const { windows, splits, at } = desktop;
  const the = (id: string) => windows.find((w) => w.id === id);
  const change = (id: string, next: Partial<PlacedWindow>): Desktop => ({ ...desktop, windows: windows.map((w) => (w.id === id ? { ...w, ...next } : w)) });
  const changeHere = (next: (w: PlacedWindow) => PlacedWindow): Desktop => ({ ...desktop, windows: windows.map((w) => (w.workspace === at ? next(w) : w)) });
  const toFront = { minimised: false, z: last(windows, 'z') };
  switch (action.type) {
    case 'open': {
      const open = the(action.id);
      return open
        ? { ...change(open.id, toFront), at: open.workspace }
        : { ...desktop, windows: [...windows, { ...newWindow(action.id, windows), workspace: at, turn: last(windows, 'turn') }] };
    }
    case 'close':
      return { ...desktop, windows: windows.filter((w) => w.id !== action.id) };
    case 'raise':
      return change(action.id, toFront);
    case 'minimise':
      return change(action.id, { minimised: true });
    case 'place':
      return change(action.id, { rect: action.rect, snap: null });
    case 'snap':
      return change(action.id, { snap: action.snap });
    case 'show-desktop':
      return changeHere((w) => ({ ...w, minimised: true }));
    case 'tile':
      return { ...changeHere((w) => ({ ...w, snap: null })), splits: splits.with(at, HALF) };
    case 'float': {
      const placed = action.area ? asPlaced(desktop, action.area) : [];
      return { ...changeHere((w) => placed.find(({ id }) => id === w.id) ?? w), splits: splits.with(at, null) };
    }
    case 'split': {
      const split = splits[at] ?? null;
      return split === null ? desktop : { ...desktop, splits: splits.with(at, inReach(split + action.by)) };
    }
    case 'swap': {
      const [one, other] = [the(action.id), the(action.with)];
      if (!one || !other) return desktop;
      return { ...desktop, windows: windows.map((w) => (w === one ? { ...w, turn: other.turn } : w === other ? { ...w, turn: one.turn } : w)) };
    }
    case 'go':
      return action.to in splits ? { ...desktop, at: action.to } : desktop;
    case 'send': {
      const sent = the(action.id);
      if (!sent || sent.workspace === action.to || !(action.to in splits)) return desktop;
      return { ...change(sent.id, { ...toFront, workspace: action.to, turn: last(windows, 'turn') }), at: action.to };
    }
  }
}

/**
 * Where each tile goes, as parts of the desktop from 0 to 1, so that they fit
 * a browser of any size. Each window takes half of what the last one left, by
 * turns across and down, or on an upright desktop down and across.
 */
export function layout(count: number, split: number, upright = false): readonly Rect[] {
  if (upright) return layout(count, split).map(({ x, y, width, height }) => ({ x: y, y: x, width: height, height: width }));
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
export function tilesOf(desktop: Desktop, area: Area): ReadonlyMap<string, Rect> {
  const split = desktop.splits[desktop.at] ?? null;
  const shown = windowsHere(desktop).filter((w) => !w.minimised);
  const places = split === null ? [] : layout(shown.length, split, isUpright(area));
  return new Map(places.map((place, i) => [shown[i]!.id, place]));
}

/** The windows here with a tile's place as their own. */
export function asPlaced(desktop: Desktop, area: Area): readonly PlacedWindow[] {
  const tiles = tilesOf(desktop, area);
  const [across, down] = [area.width - GAP, area.height - GAP];
  return windowsHere(desktop).map((w) => {
    const tile = tiles.get(w.id);
    return tile ? { ...w, rect: { x: GAP + tile.x * across, y: GAP + tile.y * down, width: tile.width * across - GAP, height: tile.height * down - GAP } } : w;
  });
}

/**
 * Where each window that can be seen is drawn. One that is not here is only
 * hidden, since its page would load again. A phone has room for the front one.
 */
export function placesOf(desktop: Desktop, screen: Screen): ReadonlyMap<string, Rect> {
  const shown = asPlaced(desktop, screen).filter((w) => !w.minimised);
  const front = frontWindow(shown);
  return new Map((screen.layout === 'phone' ? shown.filter((w) => w === front) : shown).map((w) => [w.id, drawnRect(w, screen)]));
}

/** The nearest window that way from the front one, or `undefined` at the edge. */
export function neighbour(desktop: Desktop, screen: Screen, way: Direction): DesktopWindow | undefined {
  const shown = asPlaced(desktop, screen).filter((w) => !w.minimised);
  const front = frontWindow(shown);
  if (!front) return undefined;
  const centre = (w: DesktopWindow) => {
    const { x, y, width, height } = drawnRect(w, screen);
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
export function writeWorkspaces(desktop: Desktop): string | null {
  const { windows, splits, at } = desktop;
  // `?open=` has the windows from back to front, so that is the order they come back in with nothing said.
  const asOpened = [...windows].sort((a, b) => a.z - b.z).every((w, i, all) => w.workspace === 0 && (i === 0 || w.turn > all[i - 1]!.turn));
  if (at === 0 && asOpened && splits.every((split) => split === null)) return null;
  return [at + 1, ...splits.map((split, i) => [Math.round((split ?? 0) * 100), ...windowsIn(desktop, i).map((w) => w.id)].join('_'))].join('.');
}

/** The windows of a link in their workspaces. One the link does not place is in the first, after those it does. */
export function readWorkspaces(value: string | null, windows: readonly DesktopWindow[]): Desktop {
  const start = startWith(windows);
  if (!value) return start;
  const [at, ...parts] = value.split('.');
  const read = parts.slice(0, WORKSPACES).map((part) => part.split('_'));
  const named = read.flatMap(([, ...ids], workspace) => ids.map((id) => ({ id, workspace })));
  return reduceDesktop({
    ...start,
    windows: start.windows.map((w) => {
      const turn = named.findIndex(({ id }) => id === w.id);
      return turn === -1 ? { ...w, turn: named.length + w.turn } : { ...w, turn, workspace: named[turn]!.workspace };
    }),
    splits: start.splits.map((_, i) => {
      const split = read[i]?.[0] ?? '';
      return /^\d{1,2}$/.test(split) && Number(split) ? inReach(Number(split) / 100) : null;
    }),
  }, { type: 'go', to: Number(at) - 1 });
}
