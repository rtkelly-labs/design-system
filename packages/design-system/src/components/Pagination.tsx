'use client';

import type { CSSProperties, HTMLAttributes, ReactElement, ReactNode, RefAttributes } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, MoreIcon } from '../icons';
import { cn } from '../lib/recipe';
import { paginationRange } from './paginationRange';
import { useMessages } from './LocaleProvider';
import { pagination as paginationMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

export interface PaginationProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /**
   * How many pages there are. The last page's number, not an index. Leave it out
   * when nobody has counted, and give `hasNext`: the strip then ends at the
   * current page.
   */
  totalPages?: number;
  /**
   * The page being shown, counted from 1. Marked `aria-current="page"` in the
   * page list; out-of-range values render the nearest real page as current.
   */
  currentPage: number;
  /** Whether there is a page after this one. Read only when `totalPages` is left out. */
  hasNext?: boolean;
  /**
   * Callback mode: every control is a `<button type="button">` and pressing one
   * calls this with the page it names. Pressing the current page does not call
   * it — there is nowhere to go.
   */
  onPageChange?: (page: number) => void;
  /**
   * Navigation mode: every control is an `<a>` to the URL this returns, so
   * paging survives middle-click and is crawlable. The ends carry
   * `rel="prev"` / `rel="next"`. Takes precedence over `onPageChange` when both
   * are given. Deliberately a function rather than a router: the component
   * never imports one.
   */
  getPageHref?: (page: number) => string;
  /**
   * Makes the gaps and the narrow `7 of 20` pressable. It is given the button
   * and returns it with something to open, such as a `Popover` with a field for
   * the page. `TablePagination` does this for you. Not used without `totalPages`.
   */
  renderJump?: (trigger: ReactElement) => ReactNode;
  /** The navigation region's name. Two on one page need two names. The `label` message when left out. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'pagination'>;
  /** Merged into the root's classes. For placement — margins, width, `text-end` — not colour. */
  className?: string;
}

/*
 * Every cell is the current step of the control scale (ADR 0012), and carries the strip's marker on
 * its top edge, with as much below so the number stays centred. The strip sits on the root's rule, so the current page is a thicker piece of that rule.
 */
const CELL =
  'inline-flex h-control min-w-control w-full items-center justify-center border-y-4 border-b-transparent text-control tabular-nums transition-colors motion-reduce:transition-none focus-visible:relative focus-visible:z-10';
const LIVE = 'cursor-pointer border-t-transparent text-content-secondary hover:border-t-edge-default hover:text-content-primary aria-expanded:border-t-edge-default';
// The muted role and never a fade, which took the mark below the contrast floor on both levels.
const OFF = 'cursor-not-allowed border-t-transparent text-content-muted';
const CURRENT = 'border-t-accent-primary type-strong text-content-primary';
// As wide as it is on the last page, from `::after`, so that paging does not move the arrows.
const STATUS = 'flex-col px-control whitespace-nowrap after:invisible after:h-0 after:overflow-hidden after:content-[attr(data-widest)]';

/**
 * A strip of page numbers between a previous and a next, in one of two modes.
 *
 * **Callback mode** — pass `onPageChange` and every control is a button. **Navigation
 * mode** — pass `getPageHref` and every control is a link, the same split `Button`
 * makes: paging with a URL is navigation and should behave like it. Neither mode
 * knows about a router, which is what lets any app use it.
 *
 * The page list is first, last, the current page with one neighbour either side,
 * and at most two gaps — seven slots once there are more than seven pages, each as
 * wide as the longest number, so nothing moves as the reader clicks along it. In a
 * container under 30rem the list gives way to `7 of 20`, whatever the width of the
 * window.
 *
 * At the ends the previous and next stay in place and in the tab order, announced as
 * unavailable with `aria-disabled` rather than vanishing from it with `disabled`.
 *
 * Under a table, use `TablePagination`, which also says which rows these are.
 *
 * ```tsx
 * <Pagination totalPages={20} currentPage={page} onPageChange={setPage} />
 * <Pagination totalPages={20} currentPage={7} getPageHref={(p) => `/blog/page/${p}`} />
 * ```
 */
export function Pagination(
  { ref, totalPages, currentPage, hasNext = false, onPageChange, getPageHref, renderJump, label, className, labels, ...props }: PaginationProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('pagination', paginationMessages, labels);
  // Normalised once, and everything below derives from it. Clamping only the list left the previous
  // end asking for page 9 of 3 when a filter shrank `totalPages` under the caller.
  const known = totalPages !== undefined;
  const current = Math.max(known ? Math.min(currentPage, totalPages) : currentPage, 1);
  const items = known
    ? paginationRange(totalPages, current)
    : current > 5 ? [1, 'ellipsis-start' as const, current - 2, current - 1, current]
    : Array.from({ length: current }, (_, i) => i + 1);
  const longest = String(totalPages ?? current + 1).length;
  const jump = known ? renderJump : undefined;
  const status = messages.status({ page: current, total: totalPages });
  const widest = known ? messages.status({ page: totalPages, total: totalPages }) : undefined;

  /** A way to a page: a link where it has a URL, and a button where it has not. */
  const way = (page: number, children: ReactNode, rel: 'prev' | 'next' | undefined, props: { 'data-slot': string; 'aria-label': string; className: string; 'aria-current'?: 'page' }) =>
    getPageHref ? <a href={getPageHref(page)} rel={rel} {...props}>{children}</a>
      : <button type="button" onClick={page === current ? undefined : () => onPageChange?.(page)} {...props}>{children}</button>;

  const end = (page: number, live: boolean, rel: 'prev' | 'next', name: string, icon: ReactNode) =>
    live ? (
      way(page, icon, rel, { 'data-slot': 'pagination-end', 'aria-label': name, className: cn(CELL, LIVE, 'text-content-primary') })
    ) : (
      // A button in both modes: a link with no destination is not a link.
      <button type="button" data-slot="pagination-end" aria-disabled="true" aria-label={name} className={cn(CELL, OFF)}>
        {icon}
      </button>
    );

  return (
    <div
      ref={ref}
      data-slot="pagination"
      // A query container has no width of its own, so where its parent asks for one (a flex row, a
      // shrink-to-fit box) it answers with the list's.
      className={cn('@container min-w-0 max-w-full border-t border-edge-default [contain-intrinsic-inline-size:30rem]', className)}
      {...props}
    >
      <nav data-slot="pagination-nav" aria-label={label ?? messages.label}>
        <ul
          data-slot="pagination-list"
          className="-mt-px inline-flex max-w-full align-top text-control"
          style={{ '--cell': `max(var(--ds-control-height), ${longest}ch + 18px)` } as CSSProperties}
        >
          <li>{end(current - 1, current > 1, 'prev', messages.previous, <ChevronLeftIcon size="md" />)}</li>
          <li className="@[30rem]:hidden">
            {jump
              ? jump(<button type="button" data-slot="pagination-status" data-widest={widest} className={cn(CELL, LIVE, STATUS)}>{status}</button>)
              : <span data-slot="pagination-status" data-widest={widest} className={cn(CELL, STATUS, 'border-t-transparent text-content-secondary')}>{status}</span>}
          </li>
          {items.map((item) => (
            <li key={item} aria-hidden={typeof item === 'string' && !jump ? true : undefined} className="hidden w-(--cell) min-w-control @[30rem]:block">
              {typeof item === 'number' ? (
                way(item, item, undefined, { 'data-slot': 'pagination-page', 'aria-label': messages.page({ page: item }), 'aria-current': item === current ? 'page' : undefined, className: cn(CELL, item === current ? CURRENT : LIVE) })
              ) : jump ? (
                jump(<button type="button" data-slot="pagination-ellipsis" aria-label={item === 'ellipsis-start' ? messages.earlier : messages.later} className={cn(CELL, LIVE)}><MoreIcon size="sm" /></button>)
              ) : (
                <span data-slot="pagination-ellipsis" className={cn(CELL, 'border-t-transparent text-content-muted')}><MoreIcon size="sm" /></span>
              )}
            </li>
          ))}
          <li>{end(current + 1, known ? current < totalPages : hasNext, 'next', messages.next, <ChevronRightIcon size="md" />)}</li>
        </ul>
      </nav>
    </div>
  );
}
