'use client';

/**
 * What shows that a row goes on past the edge of a phone. One rule, two shapes:
 *
 * - **Panes**, where only one fits at 390px (a board's columns): each is as wide as the page, under a
 *   `PanePager` that says `Backlog 1 of 5` and steps by one, with an `EdgeRules` line where a pane is cut off.
 * - **A strip**, where several fit (tabs, chips, a week's days): `StripArrows` stand on the edge that cuts something
 *   off, and take no height.
 *
 * Both read `useScrollCue` and wear the same border, ground and focus ring. Neither shows from `sm` up,
 * in print, or on a side with nothing more. Do not add a third.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, cn } from '@umbound/design-system';

export interface ScrollCue {
  /** Something is cut off at the start, or at the end. */
  before: boolean;
  after: boolean;
  /** The pane at the start of the view, of how many. A strip has none. */
  index: number;
  count: number;
  /** Scroll one pane back or on; a strip moves by what it shows between its arrows. */
  step: (by: -1 | 1) => void;
}

/** Which way the row goes on: to the right, or to the left in a page that reads from there. */
const onward = (el: HTMLElement): 1 | -1 => (getComputedStyle(el).direction === 'rtl' ? -1 : 1);

/** How far `item` starts after the scroller does, in the direction of reading. */
function fromStart(el: HTMLElement, item: HTMLElement): number {
  const [row, own] = [el.getBoundingClientRect(), item.getBoundingClientRect()];
  return onward(el) === 1 ? own.left - row.left : row.right - own.right;
}

/** Watches the scroller `find` returns. `panes` selects its panes; leave it out for a strip. */
export function useScrollCue(find: () => HTMLElement | null, panes?: string): ScrollCue {
  const [at, setAt] = useState({ before: false, after: false, index: 0, count: 0 });
  const findRef = useRef(find);
  useEffect(() => { findRef.current = find; });
  useEffect(() => {
    const el = findRef.current();
    if (!el) return undefined;
    const read = () => {
      const all = panes ? [...el.querySelectorAll<HTMLElement>(panes)] : [];
      const off = all.map((item) => Math.abs(fromStart(el, item)));
      // Right to left, it counts down from 0.
      const gone = Math.abs(el.scrollLeft);
      const before = gone > 1;
      const after = gone + el.clientWidth < el.scrollWidth - 1;
      // On a wide screen the last pane never reaches the start, so the end of the row counts as being on it.
      const index = Math.max(0, before && !after ? all.length - 1 : off.indexOf(Math.min(...off)));
      setAt((was) => (was.before === before && was.after === after && was.index === index && was.count === all.length ? was : { before, after, index, count: all.length }));
    };
    // The store is the laid-out page, and reading it measures every pane: once a scroll, not once a render.
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-external-store-subscription
    read();
    el.addEventListener('scroll', read, { passive: true });
    // A browser does not scroll for a focused item that is partly in view, so it would stay under an arrow.
    const reveal = (e: FocusEvent) => {
      const item = e.target as HTMLElement;
      if (item.offsetWidth < el.clientWidth) item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    if (!panes) el.addEventListener('focusin', reveal);
    const resized = new ResizeObserver(read);
    resized.observe(el);
    return () => { el.removeEventListener('scroll', read); el.removeEventListener('focusin', reveal); resized.disconnect(); };
  }, [panes]);
  const step = useCallback((by: -1 | 1) => {
    const el = findRef.current();
    if (!el) return;
    if (!panes) {
      el.scrollBy({ left: onward(el) * by * (el.clientWidth - 2 * ARROW_PX) });
      return;
    }
    const starts = [...el.querySelectorAll<HTMLElement>(panes)].map((pane) => fromStart(el, pane));
    const to = by === 1 ? starts.find((start) => start > 1) : starts.findLast((start) => start < -1);
    if (to !== undefined) el.scrollBy({ left: onward(el) * to });
  }, [panes]);
  return { ...at, step };
}

/** `size-9`, which both shapes' arrows are. */
const ARROW_PX = 36;
const ARROW = 'flex cursor-pointer items-center justify-center border-edge-default bg-surface-raised text-content-primary hover:bg-surface-sunken aria-disabled:cursor-default aria-disabled:text-content-muted aria-disabled:hover:bg-surface-raised';

/** A line down each side that a pane passes under. Put it in the `relative` box around the scroller. */
export function EdgeRules({ cue }: { cue: ScrollCue }) {
  const rule = 'pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-edge-strong sm:hidden print:hidden';
  return (
    <>
      {cue.before ? <span aria-hidden className={cn(rule, 'start-0')} /> : null}
      {cue.after ? <span aria-hidden className={cn(rule, 'end-0')} /> : null}
    </>
  );
}

/** Panes: which one is in view, and a step to either side. */
export function PanePager({ cue, name, noun }: { cue: ScrollCue; name: ReactNode; noun: string }) {
  // Not `disabled` at an end: that would drop the focus of whoever has just pressed it.
  const arrow = (by: -1 | 1, more: boolean) => (
    <button type="button" aria-label={`${by === 1 ? 'Next' : 'Previous'} ${noun}`} aria-disabled={!more || undefined} onClick={() => cue.step(by)} className={cn(ARROW, 'size-9 border', by === 1 && '-ms-px')}>
      {by === 1 ? <ChevronRightIcon size="sm" /> : <ChevronLeftIcon size="sm" />}
    </button>
  );
  return (
    <div className="mb-2 flex items-center justify-between gap-3 sm:hidden print:hidden">
      <p role="status" className="m-0 type-label text-content-primary">
        {name} <span className="type-normal tabular-nums text-content-secondary">{cue.index + 1} of {cue.count}</span>
      </p>
      <span className="flex">
        {arrow(-1, cue.before)}
        {arrow(1, cue.after)}
      </span>
    </div>
  );
}

/** Goes on the `relative` box around a strip: an item that takes the focus stops clear of the arrows. */
export const STRIP = 'relative max-sm:[&_.overflow-x-auto]:scroll-px-9';

/**
 * A strip: an arrow on each edge that cuts something off, inside the strip's own frame. For a pointer
 * alone: the keyboard moves through the strip's own items, and `useScrollCue` brings each into view as it takes the focus.
 */
export function StripArrows({ cue, className }: { cue: ScrollCue; className?: string }) {
  const arrow = 'absolute inset-y-px z-20 w-9 sm:hidden print:hidden';
  return (
    <>
      {cue.before ? <button type="button" tabIndex={-1} aria-hidden onClick={() => cue.step(-1)} className={cn(ARROW, arrow, 'start-px border-e', className)}><ChevronLeftIcon size="sm" /></button> : null}
      {cue.after ? <button type="button" tabIndex={-1} aria-hidden onClick={() => cue.step(1)} className={cn(ARROW, arrow, 'end-px border-s', className)}><ChevronRightIcon size="sm" /></button> : null}
    </>
  );
}
