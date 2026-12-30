'use client';

import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/recipe';
import { paginationRange } from './paginationRange';

export interface PaginationProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** How many pages there are. The last page's number, not an index. */
  totalPages: number;
  /**
   * The page being shown, counted from 1. Marked `aria-current="page"` in the
   * page list; out-of-range values render the nearest real page as current.
   */
  currentPage: number;
  /**
   * Callback mode: every control is a `<button type="button">` and pressing one
   * calls this with the page it names. Pressing the current page does not call
   * it — there is nowhere to go.
   */
  onPageChange?: (page: number) => void;
  /**
   * Navigation mode: every control is an `<a>` to the URL this returns, so
   * paging survives middle-click and is crawlable. PREV and NEXT carry
   * `rel="prev"` / `rel="next"`. Takes precedence over `onPageChange` when both
   * are given. Deliberately a function rather than a router: the component
   * never imports one.
   */
  getPageHref?: (page: number) => string;
  /** Merged into the root's classes. For placement — margins, width — not colour. */
  className?: string;
}

/*
 * Every box in the strip is the current step of the control scale — its
 * container's (ADR 0012), `md` (40px) outside any — a fixed border box with its
 * label centred, so the strip is the height of a `Button` beside it, and the
 * pressed current page sits level with the rest.
 */
const STEP = 'inline-flex items-center justify-center h-control text-control';

const activeBtnClasses =
  STEP + ' border-2 border-edge-strong text-content-inverse px-control type-strong strong:shadow-hard-md hover:shadow-hard-lg active:translate-x-1 active:translate-y-1 active:shadow-none transition-all';
// The colours `Button` and `Input` use when disabled. Fading the control instead
// took its label below the contrast floor on both levels.
const disabledBtnClasses =
  STEP + ' cursor-not-allowed border-2 border-edge-subtle bg-surface-sunken text-content-muted px-control type-strong';

/*
 * A page item shares the ends' press language and swaps their fill for the
 * resting surface. The current page is told apart two ways, only one of them
 * colour: it is filled, and it sits pressed in — offset, shadowless — where the
 * others stand proud. `aria-current` says it to a screen reader.
 *
 * The ellipses are `aria-hidden`: a gap is visual shorthand, and the page
 * labels either side of it already say what is missing.
 */
const pageItemClasses = STEP + ' min-w-control px-2 type-strong border-2 border-edge-strong';

/*
 * PREV, NEXT and the status never wrap their own text. In a narrow container the
 * ends take the `sm` step's inset instead of the `md` one, which lets the three sit
 * on one line at 412px rather than breaking `<< PREV` over two.
 *
 * 38rem is the room the list needs: PREV, seven slots and NEXT at the `lg` step with
 * three-digit pages measure 582px.
 */
const endClasses = 'whitespace-nowrap px-control-sm @[38rem]:px-control';
// `Prev` where the whole word would push NEXT onto a second line.
const PREVIOUS = <>Prev<span className="hidden @[24rem]:inline">ious</span></>;
const pageClasses = cn(activeBtnClasses, pageItemClasses, 'bg-surface-base text-content-primary');
const currentPageClasses = cn(
  pageItemClasses,
  'bg-accent-secondary text-content-inverse translate-x-1 translate-y-1',
);

/**
 * Previous / next paging with a numbered page list, in one of two modes.
 *
 * **Callback mode** — pass `onPageChange` and every control is a button. **Navigation
 * mode** — pass `getPageHref` and every control is a link, the same split `Button`
 * makes: paging with a URL is navigation and should behave like it. Neither mode
 * knows about a router, which is what lets any app use it.
 *
 * The page list is first, last, the current page with one neighbour either side,
 * and at most two ellipses — seven slots once there are more than seven pages,
 * whatever the current page, so the strip never changes width as the reader
 * clicks along it. In a container under 38rem the list gives way to the
 * `7 / 20` status rather than wrapping onto a second line, whatever the width of
 * the window.
 *
 * At the ends PREV and NEXT stay in place and in the tab order, announced as
 * unavailable with `aria-disabled` rather than vanishing from it with `disabled`.
 *
 * ```tsx
 * <Pagination totalPages={20} currentPage={page} onPageChange={setPage} />
 * <Pagination totalPages={20} currentPage={7} getPageHref={(p) => `/blog/page/${p}`} />
 * ```
 */
export const Pagination = forwardRef<HTMLDivElement, PaginationProps>(function Pagination(
  { totalPages, currentPage, onPageChange, getPageHref, className = '', ...props },
  ref,
) {
  // Normalised once, and everything below derives from it: the list, the end
  // controls and the compact status. Clamping only the list left PREV asking
  // for page 9 of 3 when a filter shrank `totalPages` under the caller.
  const current = Math.min(Math.max(currentPage, 1), totalPages);
  const hasPrev = current > 1;
  const hasNext = current < totalPages;
  const prevPageNum = current - 1;
  const nextPageNum = current + 1;
  const items = paginationRange(totalPages, current);

  const go = (page: number) => {
    if (onPageChange) onPageChange(page);
  };

  /*
   * An end with nowhere to go. A button in both modes — a link with no
   * destination is not a link — and `aria-disabled` rather than `disabled`, so
   * it stays focusable and a screen reader meets it and hears that it is
   * unavailable instead of finding it missing.
   */
  const renderDisabledEnd = (label: string, text: ReactNode): ReactNode => (
    <button type="button" data-slot="pagination-end" className={cn(disabledBtnClasses, endClasses)} aria-disabled="true" aria-label={label}>
      {text}
    </button>
  );

  const renderEnd = (
    page: number,
    rel: 'prev' | 'next',
    label: string,
    text: ReactNode,
    fill: string,
  ): ReactNode => {
    if (getPageHref) {
      return (
        <a href={getPageHref(page)} rel={rel} aria-label={label} data-slot="pagination-end" className={cn(activeBtnClasses, endClasses, fill)}>
          {text}
        </a>
      );
    }
    return (
      <button type="button" data-slot="pagination-end" onClick={() => go(page)} className={cn(activeBtnClasses, endClasses, fill)} aria-label={label}>
        {text}
      </button>
    );
  };

  const renderPage = (page: number): ReactNode => {
    const isCurrent = page === current;
    const label = `Page ${page}`;
    const text = page;
    const className = isCurrent ? currentPageClasses : pageClasses;

    if (getPageHref) {
      return (
        <a
          href={getPageHref(page)}
          aria-label={label}
          aria-current={isCurrent ? 'page' : undefined}
          className={className}
          data-slot="pagination-page"
        >
          {text}
        </a>
      );
    }
    return (
      <button
        type="button"
        onClick={isCurrent ? undefined : () => go(page)}
        aria-label={label}
        aria-current={isCurrent ? 'page' : undefined}
        className={className}
        data-slot="pagination-page"
      >
        {text}
      </button>
    );
  };

  return (
    <div
      ref={ref}
      data-slot="pagination"
      // A query container has no width of its own, so where its parent asks for one (a flex row, a
      // shrink-to-fit box) it answers with the list's.
      className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:38rem] pt-6 pb-8', className)}
      {...props}
    >
      {/* Under 24rem PREV is short and the gap is 8px, which fits a phone at the `lg` step and a 240px pane.
          Where the row still runs out, NEXT wraps under it rather than past the container's edge. */}
      <nav data-slot="pagination-nav" className="flex flex-wrap justify-between items-center gap-x-2 gap-y-2 @[38rem]:gap-x-4 type-body text-control tabular-nums" aria-label="Pagination Navigation">
        {hasPrev
          ? renderEnd(prevPageNum, 'prev', 'Previous Page', PREVIOUS, 'bg-accent-primary')
          : renderDisabledEnd('Previous Page', PREVIOUS)}
        {/* As wide as it is on the last page, from `::after`, so that paging does not move what is beside it. */}
        <span data-slot="pagination-status" data-widest={`${totalPages} / ${totalPages}`} className="inline-flex h-control flex-col justify-center text-center after:invisible after:h-0 after:overflow-hidden after:content-[attr(data-widest)] text-control @[38rem]:hidden whitespace-nowrap text-content-primary type-strong border-2 border-edge-strong px-control-sm bg-surface-base">
          {current} / {totalPages}
        </span>
        <ul data-slot="pagination-list" className="hidden @[38rem]:flex items-center gap-3">
          {items.map((item) =>
            typeof item === 'number' ? (
              <li key={item}>{renderPage(item)}</li>
            ) : (
              <li key={item} aria-hidden="true" data-slot="pagination-ellipsis" className="inline-flex h-control min-w-control items-center justify-center text-control type-strong text-content-primary">
                ...
              </li>
            ),
          )}
        </ul>
        {hasNext
          ? renderEnd(nextPageNum, 'next', 'Next Page', 'Next', 'bg-accent-tertiary')
          : renderDisabledEnd('Next Page', 'Next')}
      </nav>
    </div>
  );
});
