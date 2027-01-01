import type { RegisterableHotkey } from '@tanstack/react-hotkeys';
import { WORKSPACES } from './workspaces.ts';

/**
 * Every key of the desktop. This one list binds them, tells the apps which to
 * pass on, and is what the list of keys shows, so none can be missing there.
 *
 * Omarchy's keys, with Alt for its Super: a browser never gets Super, which is
 * the system's own, and keeps Ctrl or Command with W, T and N for itself.
 */
export interface DesktopKey {
  id: string;
  hotkey: RegisterableHotkey & string;
  label: string;
  group: string;
}

const numbers = Array.from({ length: WORKSPACES }, (_, i) => i + 1);

export const KEYS: readonly DesktopKey[] = [
  { id: 'keys', hotkey: 'Alt+K', label: 'Commands and keys', group: 'Desktop' },
  { id: 'overview', hotkey: 'Alt+O', label: 'Show all windows', group: 'Desktop' },
  { id: 'desktop', hotkey: 'Alt+D', label: 'Show the desktop', group: 'Desktop' },
  { id: 'clipboard', hotkey: 'Alt+V', label: 'Clipboard', group: 'Desktop' },
  { id: 'left', hotkey: 'Alt+ArrowLeft', label: 'Go to the window on the left', group: 'Windows' },
  { id: 'right', hotkey: 'Alt+ArrowRight', label: 'Go to the window on the right', group: 'Windows' },
  { id: 'up', hotkey: 'Alt+ArrowUp', label: 'Go to the window above', group: 'Windows' },
  { id: 'down', hotkey: 'Alt+ArrowDown', label: 'Go to the window below', group: 'Windows' },
  { id: 'move-left', hotkey: 'Alt+Shift+ArrowLeft', label: 'Move the window left', group: 'Windows' },
  { id: 'move-right', hotkey: 'Alt+Shift+ArrowRight', label: 'Move the window right', group: 'Windows' },
  { id: 'move-up', hotkey: 'Alt+Shift+ArrowUp', label: 'Move the window up', group: 'Windows' },
  { id: 'move-down', hotkey: 'Alt+Shift+ArrowDown', label: 'Move the window down', group: 'Windows' },
  { id: 'tile', hotkey: 'Alt+T', label: 'Tile the windows, or let them float', group: 'Windows' },
  { id: 'wider', hotkey: 'Alt+=', label: 'Make the first tile larger', group: 'Windows' },
  { id: 'narrower', hotkey: 'Alt+-', label: 'Make the first tile smaller', group: 'Windows' },
  { id: 'full', hotkey: 'Alt+F', label: 'Full size, or back', group: 'Windows' },
  { id: 'minimise', hotkey: 'Alt+M', label: 'Minimise the window', group: 'Windows' },
  { id: 'close', hotkey: 'Alt+W', label: 'Close the window', group: 'Windows' },
  ...numbers.map((n) => ({ id: `go-${n}`, hotkey: `Alt+${n}` as DesktopKey['hotkey'], label: `Go to workspace ${n}`, group: 'Workspaces' })),
  ...numbers.map((n) => ({ id: `send-${n}`, hotkey: `Alt+Shift+${n}` as DesktopKey['hotkey'], label: `Move the window to workspace ${n}`, group: 'Workspaces' })),
];
