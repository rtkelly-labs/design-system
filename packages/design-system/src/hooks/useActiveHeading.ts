'use client';

import { useMemo, useSyncExternalStore } from 'react';

export interface UseActiveHeadingOptions {
  /**
   * Distance from the top of the viewport, in px, that counts as the "reading
   * line". A heading is active once it scrolls above this line. Defaults to
   * reading the `--docs-header-height` custom property so scroll-spy stays in
   * sync with the sticky header without callers passing the number around.
   */
  offset?: number;
  /** Disable the listener entirely (e.g. when no TOC is rendered). */
  enabled?: boolean;
}

/** The element that scrolls the heading, or `null` when the window does. */
function scrollerOf(heading: Element | null): Element | null {
  for (let el = heading?.parentElement; el && el !== document.body; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) return el;
  }
  return null;
}

/** Where the reading line is below the top of what scrolls: `offset`, or the sticky header's height. */
function resolveOffset(offset: number | undefined): number {
  if (typeof offset === 'number') return offset;
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--docs-header-height');
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** The last heading above the reading line, or `null` above the first. */
function headingAtLine(headingIds: readonly string[], offset: number | undefined): string | null {
  // A little breathing room below the header so a heading counts as "read"
  // just before it tucks underneath it.
  const scroller = scrollerOf(document.getElementById(headingIds[0] ?? ''));
  const line = (scroller?.getBoundingClientRect().top ?? 0) + resolveOffset(offset) + 24;

  // Bottom of the page: the final sections may be too short to ever cross
  // the line, so pin to the last heading instead of leaving it unreachable.
  const scrolledToBottom = scroller
    ? scroller.clientHeight + scroller.scrollTop >= scroller.scrollHeight - 2
    : window.innerHeight + window.scrollY >= document.body.scrollHeight - 2;
  if (scrolledToBottom) return headingIds[headingIds.length - 1] ?? null;

  let current: string | null = null;
  for (const id of headingIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.getBoundingClientRect().top <= line) current = id;
    else break;
  }
  return current;
}

/** The active heading as a store: measured when it is subscribed to and as the page scrolls, never while rendering. */
function headingStore(headingIds: readonly string[], offset: number | undefined) {
  let active: string | null = null;
  return {
    get: () => active,
    subscribe: (onChange: () => void) => {
      if (headingIds.length === 0) return () => {};
      let frame = 0;
      const measure = () => {
        frame = 0;
        active = headingAtLine(headingIds, offset);
        onChange();
      };
      const onScroll = () => {
        if (!frame) frame = window.requestAnimationFrame(measure);
      };

      measure();
      // Captured, because an element's scroll event does not bubble to the window.
      window.addEventListener('scroll', onScroll, { passive: true, capture: true });
      window.addEventListener('resize', onScroll);
      return () => {
        if (frame) window.cancelAnimationFrame(frame);
        window.removeEventListener('scroll', onScroll, { capture: true });
        window.removeEventListener('resize', onScroll);
      };
    },
  };
}

/**
 * Scroll-spy over a list of heading ids. Returns the id of the heading the
 * reader is currently inside — the last one whose top edge has passed the
 * reading line — or `null` above the first heading.
 *
 * Uses measured rects on a rAF-throttled scroll listener rather than an
 * IntersectionObserver. "Last heading above a line" is awkward to express as an
 * observer `rootMargin` (a heading scrolled far past the top stops intersecting
 * and would stop reporting), and doc pages have few enough headings that
 * measuring them is cheap.
 *
 * The page may scroll itself rather than the window, as it does inside
 * `AppShell`; the reading line and the end of the page are then that
 * element's.
 */
export function useActiveHeading(
  ids: readonly string[],
  { offset, enabled = true }: UseActiveHeadingOptions = {},
): string | null {
  // Depend on the joined key rather than the array identity: callers almost
  // always build `ids` inline from a TOC, so a fresh array arrives every render
  // and an identity dep would rebind the listener continuously.
  const key = enabled ? ids.join('|') : '';
  const store = useMemo(() => headingStore(key ? key.split('|') : [], offset), [key, offset]);
  return useSyncExternalStore(store.subscribe, store.get, () => null);
}
