'use client';

import { useCallback, useRef } from 'react';

/**
 * Gives focus to what opens a popup when the popup goes and takes focus with it.
 *
 * Base UI gives focus back itself, except from a popup that was opened again before it had gone. Only
 * focus that goes with the popup is lost: anywhere else, off the page too, is where the reader put it.
 *
 * The first ref is for what opens it, the second for the part that is taken off the page.
 */
export function useFocusReturn<T extends HTMLElement = HTMLButtonElement>() {
  const opener = useRef<T>(null);
  const attach = useCallback((popup: HTMLDivElement | null) => () => {
    // A frame later, or the Enter that chose an item would go on to press the trigger.
    if (popup?.contains(document.activeElement)) requestAnimationFrame(() => {
      if (document.activeElement === document.body) opener.current?.focus({ preventScroll: true });
    });
  }, []);
  return [opener, attach] as const;
}
