import { detectPlatform, getHotkeyManager } from '@tanstack/react-hotkeys';
import type { Hotkey } from '@tanstack/react-hotkeys';

/**
 * Whether typing in a field comes before a key. The arrows always do: with Alt
 * they move by words on a Mac, and open a date or a list elsewhere. On a Mac
 * Option and a letter types a character, so there every key does.
 */
export const givesWay = (key: string) => key.includes('Arrow') || detectPlatform() === 'mac';

/**
 * Says which of the desktop's keys was pressed in an app's page. The desktop
 * cannot hear them itself: a key goes to the page it is pressed in and no
 * further, in a frame as anywhere.
 */
export function listenForKeys(page: Document, keys: readonly string[], onKey: (key: string) => void): () => void {
  const handles = keys.map((key) => getHotkeyManager().register(
    key as Hotkey,
    // Held down it would close one window after another.
    (event) => { if (!event.repeat) onKey(key); },
    { target: page, ignoreInputs: givesWay(key) },
  ));
  return () => handles.forEach((handle) => handle.unregister());
}
