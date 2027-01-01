import { frontWindow } from './windows.ts';
import type { Screen } from './screen.ts';
import type { Snap } from './windows.ts';
import { isTiled, neighbour, windowsHere } from './workspaces.ts';
import type { Desktop, DesktopAction, Direction, WindowAction } from './workspaces.ts';

/** What a key does. `null` is nothing: at the edge there is no window that way. */
export type Command = () => DesktopAction | null;

const WIDER = 0.05;
const WAYS: readonly Direction[] = ['left', 'right', 'up', 'down'];
/** Where a window that floats goes: to a half, to full size or back to its own. */
const PLACE: Record<Direction, Snap | null> = { left: 'left', right: 'right', up: 'full', down: null };

const each = <T>(all: readonly T[], one: (item: T, index: number) => [string, Command]): Record<string, Command> => Object.fromEntries(all.map(one));

/** What each key does to the windows, by its id in `KEYS`. One that is not here cannot be used now. */
export function commandsOf(desktop: Desktop, screen: Screen): Readonly<Record<string, Command>> {
  const here = windowsHere(desktop);
  const front = frontWindow(here);
  const tiled = isTiled(desktop);
  const always = {
    ...(front && {
      desktop: () => ({ type: 'show-desktop' }),
      minimise: () => ({ type: 'minimise', id: front.id }),
      close: () => ({ type: 'close', id: front.id }),
    }),
  } satisfies Record<string, Command>;
  // One app at a time has nowhere to be put.
  if (screen.layout === 'phone') return always;
  return {
    ...always,
    ...(here.length > 0 && {
      tile: () => ({ type: tiled ? 'float' : 'tile' }),
      ...each(WAYS, (way) => [way, () => {
        const to = neighbour(desktop, screen, way);
        return to ? { type: 'raise', id: to.id } : null;
      }]),
    }),
    ...(tiled && here.filter((w) => !w.minimised).length > 1 && {
      wider: () => ({ type: 'split', by: WIDER }),
      narrower: () => ({ type: 'split', by: -WIDER }),
    }),
    ...(front && {
      full: () => ({ type: 'snap', id: front.id, snap: front.snap === 'full' ? null : 'full' }),
      ...each(WAYS, (way) => [`move-${way}`, () => {
        if (!tiled) return { type: 'snap', id: front.id, snap: PLACE[way] };
        const to = neighbour(desktop, screen, way);
        return to ? { type: 'swap', id: front.id, with: to.id } : null;
      }]),
    }),
    ...each(desktop.splits, (_, to) => [`go-${to + 1}`, () => ({ type: 'go', to })]),
    ...(front && each(desktop.splits.map((_, to) => to).filter((to) => to !== desktop.at), (to) => [`send-${to + 1}`, () => ({ type: 'send', id: front.id, to })])),
  };
}

/** A window that is moved by hand, or to a half, takes its workspace out of tiles, with the others left where they were. */
export function byHand(desktop: Desktop, action: WindowAction, area: Screen): readonly DesktopAction[] {
  const moves = action.type === 'place' || (action.type === 'snap' && (action.snap === 'left' || action.snap === 'right'));
  return moves && isTiled(desktop) && windowsHere(desktop).some((w) => w.id === action.id) ? [{ type: 'float', area }, action] : [action];
}
