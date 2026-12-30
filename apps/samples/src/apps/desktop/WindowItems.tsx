import { MenuItem, MenuSeparator } from '@rtkelly-labs/design-system';
import type { DesktopWindow, Snap } from './windows';

const PLACES: readonly [label: string, snap: Snap | null][] = [['Left half', 'left'], ['Right half', 'right'], ['Full size', 'full'], ['Own size', null]];

export interface WindowItemsProps {
  /** The window they are about. With none, they are all unavailable. */
  window?: DesktopWindow;
  /** To an edge, to full size, or with `null` back to its own size. Without it there is only one place to be. */
  onSnap?: (id: string, snap: Snap | null) => void;
  onMinimise: (id: string) => void;
  onClose: (id: string) => void;
}

/** Once the menu has closed: until then nothing outside it can take focus, and each of these gives it to something. */
const after = (act: () => void) => () => void setTimeout(act);

/** What can be done to one window, for the bar's menu and for a right click on the window or on its button. */
export function WindowItems({ window: win, onSnap, onMinimise, onClose }: WindowItemsProps) {
  return (
    <>
      {onSnap && PLACES.map(([label, snap]) => (
        <MenuItem key={label} disabled={!win || (win.snap === snap && !win.minimised)} onClick={after(() => win && onSnap(win.id, snap))}>{label}</MenuItem>
      ))}
      {onSnap && <MenuSeparator />}
      <MenuItem disabled={!win || win.minimised} onClick={after(() => win && onMinimise(win.id))}>Minimise</MenuItem>
      <MenuItem disabled={!win} onClick={after(() => win && onClose(win.id))}>Close</MenuItem>
    </>
  );
}
