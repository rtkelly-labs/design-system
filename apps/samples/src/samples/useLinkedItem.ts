'use client';

import { useEffect, useEffectEvent } from 'react';

const LINKED = 'linked-item';

/** What the desktop asked for last, kept for a sample that has yet to start. */
let asked: { item: string; then: () => void } | null = null;

/** Goes to one thing in the sample on this page, and `then` calls back, whatever came of it. */
export function linkTo(item: string, then: () => void): void {
  asked = { item, then };
  window.dispatchEvent(new Event(LINKED));
}

/** A link names one thing in a sample with `?item=`: `/inbox/?item=DS-0871`. In a window of the desktop, the desktop does. */
const linkedItem = () => asked?.item ?? new URLSearchParams(location.search).get('item');

/**
 * Calls back with the thing this page was linked to, on arrival and each time
 * it is linked to again. An id the sample does not have is the caller's to ignore.
 */
export function useLinkedItem(onItem: (id: string) => void): void {
  const take = useEffectEvent(() => {
    const id = linkedItem();
    if (id) onItem(id);
    asked?.then();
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

/**
 * Scrolls to `element` in this page alone. `scrollIntoView` goes on into the
 * page around it, and moves a desktop that is not meant to scroll at all.
 */
export function reveal(element: Element): void {
  for (let box = element.parentElement; box; box = box.parentElement) {
    const page = box === document.scrollingElement;
    if (!page && !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
    const { top, height } = element.getBoundingClientRect();
    const frame = page ? { top: 0, height: window.innerHeight } : box.getBoundingClientRect();
    // At once: what opens over it next would stop a smooth scroll on its way.
    box.scrollBy({ top: top + height / 2 - (frame.top + frame.height / 2), behavior: 'instant' });
  }
}
