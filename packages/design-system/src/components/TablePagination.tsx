'use client';

import { useEffect, useRef } from 'react';
import type { HTMLAttributes, RefAttributes } from 'react';
import { cn } from '../lib/recipe';
import { PageJump } from './PageJump';
import { Pagination } from './Pagination';
import { pageForSize } from './paginationRange';
import { Select } from './Select';
import { Spinner } from './Spinner';
import { useMessages } from './LocaleProvider';
import { tablePagination as tablePaginationMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

export interface TablePaginationProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The page being shown, counted from 1. */
  currentPage: number;
  /** How many rows a page holds. */
  pageSize: number;
  /** How many rows there are on every page together. Leave it out when nobody has counted, and give `hasNext`. */
  rowCount?: number;
  /**
   * How well `rowCount` is known. Only an `exact` count gives a number of pages;
   * `at-least` reads `of 10,000+` and `about` reads `of about 10,000`, and both need `hasNext`.
   */
  rowCountIs?: 'exact' | 'at-least' | 'about';
  /**
   * Whether there is a page after this one. Read only when the count is missing or not exact.
   * On the last page you can count: give `rowCount` the pages before it and the rows you have.
   */
  hasNext?: boolean;
  /** Called with the page to show. */
  onPageChange: (page: number) => void;
  /** Shows the page sizes. Called with the new size, and the page that keeps the first row on screen where it is. */
  onPageSizeChange?: (pageSize: number, page: number) => void;
  /** The page sizes to choose from. */
  pageSizes?: readonly number[];
  /** What the rows are, in the plural: `runs`. The `rows` message when left out. */
  noun?: string;
  /** The next page is loading, and the rows on screen are still the last one's. */
  busy?: boolean;
  /** The page list's name. Two on one page need two names. The `label` message when left out. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'tablePagination'>;
}

/**
 * The foot of a table: which rows these are, how many to a page, and the way to the others.
 *
 * It sits on the table's bottom rule. A gap in the page list opens a field for a page number, so any
 * page is two presses away. With one page there is nothing to turn, and only the count is left.
 *
 * When the total is not known, or is a guess, say so with `rowCountIs` and `hasNext`: the foot then
 * makes no claim about the last page.
 *
 * ```tsx
 * <TablePagination currentPage={page} pageSize={25} rowCount={3204} noun="runs" onPageChange={setPage} />
 * <TablePagination currentPage={page} pageSize={25} rowCount={10000} rowCountIs="at-least" hasNext onPageChange={setPage} />
 * ```
 */
export function TablePagination(
  {
    ref,
    currentPage, pageSize, rowCount, rowCountIs = 'exact', hasNext, onPageChange, onPageSizeChange,
    pageSizes = [10, 25, 50], noun: givenNoun, busy = false, label, className, labels, ...props
  }: TablePaginationProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('tablePagination', tablePaginationMessages, labels);
  const noun = givenNoun ?? messages.rows;
  const exact = rowCount !== undefined && rowCountIs === 'exact';
  const totalPages = exact ? Math.max(1, Math.ceil(rowCount / pageSize)) : undefined;
  const page = Math.max(1, Math.min(currentPage, totalPages ?? currentPage));
  const last = exact ? Math.min(page * pageSize, rowCount) : page * pageSize;
  const range = messages.range({ first: (page - 1) * pageSize + 1, last });
  const status = messages.status({ range, noun, count: rowCount || undefined, countIs: rowCountIs });
  // The range is drawn strong wherever the sentence has it.
  const at = status.indexOf(range);
  // A size the caller is using but did not list still has to be the one chosen.
  const sizes = [...new Set([...pageSizes, pageSize])].sort((a, b) => a - b);

  // A jump can remove the gap it was made from, and focus with it. The page it went to is still there.
  const strip = useRef<HTMLDivElement>(null);
  const jumpedTo = useRef<number>(undefined);
  useEffect(() => {
    if (jumpedTo.current === page && document.activeElement === document.body) strip.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    jumpedTo.current = undefined;
  }, [page]);
  const jump = (to: number) => { jumpedTo.current = to; onPageChange(to); };

  return (
    <div
      ref={ref}
      data-slot="table-pagination"
      data-control-size="sm"
      className={cn('flex min-h-control flex-wrap items-start gap-x-6 border-t border-edge-default text-control', className)}
      {...props}
    >
      <p role="status" data-slot="table-pagination-status" className="flex min-h-control items-center gap-2 tabular-nums text-content-secondary">
        {busy && <Spinner size="sm" label={messages.loadingPage({ page })} />}
        {exact && rowCount === 0 ? messages.none({ noun }) : (
          <span>{at < 0 ? status : <>{status.slice(0, at)}<span className="type-strong text-content-primary">{range}</span>{status.slice(at + range.length)}</>}</span>
        )}
      </p>
      {onPageSizeChange && (
        // A step smaller than the foot, so its box stands clear of the rule.
        <span data-control-size="xs" className="flex h-control-sm items-center">
          <Select
            label={messages.perPage}
            labelPlacement="beside"
            value={String(pageSize)}
            options={sizes.map((size) => ({ value: String(size), label: String(size) }))}
            onValueChange={(size) => onPageSizeChange(Number(size), pageForSize(page, pageSize, Number(size)))}
          />
        </span>
      )}
      {totalPages !== 1 && (
        <Pagination
          ref={strip}
          className="-mt-px min-w-48 flex-1 text-end"
          label={label ?? messages.label}
          currentPage={page}
          totalPages={totalPages}
          hasNext={hasNext}
          onPageChange={onPageChange}
          renderJump={totalPages === undefined ? undefined : (trigger) => <PageJump trigger={trigger} totalPages={totalPages} currentPage={page} onPageChange={jump} />}
        />
      )}
    </div>
  );
}
