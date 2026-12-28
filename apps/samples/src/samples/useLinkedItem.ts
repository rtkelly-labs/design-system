'use client';

import { useEffect, useEffectEvent } from 'react';

/** Sent to a page in a window of the desktop when its frame's `data-item` has been set. */
export const LINKED = 'linked-item';

/**
 * A link names one thing in a sample with `?item=`: `/inbox/?item=DS-0871`. In
 * a window of the desktop it is on the frame instead, which can be set again
 * without loading the page, and whether or not the page has started.
 */
const linkedItem = () => window.frameElement?.getAttribute('data-item') ?? new URLSearchParams(location.search).get('item');

/**
 * Calls back with the thing this page was linked to, on arrival and each time
 * it is linked to again. An id the sample does not have is the caller's to ignore.
 */
export function useLinkedItem(onItem: (id: string) => void): void {
  const take = useEffectEvent(() => {
    const id = linkedItem();
    if (id) onItem(id);
  });
  useEffect(() => {
    let gone = false;
    // Never from inside the effect, so that a caller may `flushSync` and then go to what it drew.
    const listen = () => queueMicrotask(() => {
      if (!gone) take();
    });
    listen();
    window.addEventListener(LINKED, listen);
    return () => {
      gone = true;
      window.removeEventListener(LINKED, listen);
    };
  }, []);
}
