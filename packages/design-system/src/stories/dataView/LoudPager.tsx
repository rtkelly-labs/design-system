import { useId, useState } from 'react';
import type { CSSProperties } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, Select, Spinner } from '../..';
import { PageJump } from '../../components/PageJump';
import { pageForSize } from '../../components/paginationRange';
import { cn } from '../../lib/recipe';
import { plain as n } from '../smallCharts/measure';
import type { TablePagerProps } from './Pager';
import { ChartNote, PagerChart } from './PagerChart';
import { plainShape } from './shape';
import type { Shape } from './shape';

const STEP =
  'inline-flex h-16 w-16 cursor-pointer items-center justify-center border-2 border-edge-strong shadow-hard-md focus-visible:relative focus-visible:z-10 '
  + 'active:translate-x-1 active:translate-y-1 active:shadow-none '
  + 'aria-disabled:translate-0 aria-disabled:cursor-not-allowed aria-disabled:border-edge-default aria-disabled:bg-surface-sunken aria-disabled:text-content-muted aria-disabled:shadow-none';

/** Pages seen are blocks. Past them the end is not known, so it is hatched, which is how this system draws what is not finished. */
function OpenTrack({ page, hasNext }: { page: number; hasNext: boolean }) {
  const hatch = useId();
  return (
    <div aria-hidden="true" className="flex h-16 items-end gap-0.5 border-b-2 border-edge-strong">
      {Array.from({ length: Math.min(page, 24) }, (_, i, last = Math.min(page, 24) - 1) => <span key={i} className={cn('h-[45%] w-5 min-w-1 shrink', i === last ? 'h-full bg-accent-primary' : 'bg-edge-default')} />)}
      {hasNext && (
        <svg className="h-[45%] min-w-8 flex-1 text-edge-default">
          <pattern id={hatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" x2="0" y1="0" y2="7" stroke="currentColor" strokeWidth="3" /></pattern>
          <rect width="100%" height="100%" fill={`url(#${hatch})`} />
        </svg>
      )}
    </div>
  );
}

type LoudFootProps = Omit<TablePagerProps, 'weight'> & { totalPages?: number; hasNext: boolean; label: string };

/** The loud foot: the page as a figure, all of the pages as a drawing, and one filled button that goes on. */
export function LoudFoot({ currentPage: page, totalPages, hasNext, pageSize, rowCount, rowCountIs = 'exact', noun = 'rows', busy, shape, stretch, onStretch, tools, label, pageSizes = [10, 25, 50], onPageChange, onPageSizeChange }: LoudFootProps) {
  const [draft, setDraft] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const shown = draft ?? page;
  const known = totalPages !== undefined;
  const last = known ? Math.min(shown * pageSize, rowCount!) : shown * pageSize;
  if (rowCount === 0) return null;
  const total = rowCount === undefined ? '' : { exact: `of ${n(rowCount)} `, 'at-least': `of ${n(rowCount)}+ `, about: `of about ${n(rowCount)} ` }[rowCountIs];
  const figure = (
    <div className="flex items-end gap-2 leading-none tabular-nums @2xl:min-w-(--figure)" style={known ? { '--figure': `${String(totalPages).length * 3 + 1 + (String(totalPages).length + 3) * 0.7}rem` } as CSSProperties : undefined}>
      {known && totalPages > 1 ? (
        <PageJump
          align="start" totalPages={totalPages} currentPage={page} onPageChange={onPageChange}
          trigger={<button type="button" aria-label={`Page ${page} of ${totalPages}. Go to another page`} className="cursor-pointer text-[5.5rem] leading-[4rem] font-bold tracking-tight hover:text-accent-primary aria-expanded:text-accent-primary">{shown}</button>}
        />
      ) : <span className="text-[5.5rem] leading-[4rem] font-bold tracking-tight">{shown}</span>}
      <span className="text-lg font-semibold whitespace-nowrap text-content-secondary">{known ? `of ${n(totalPages)}` : 'so far'}</span>
    </div>
  );
  const steps = (
    <nav aria-label={label} className="flex gap-3 pe-1 pb-1">
      <button type="button" aria-label="Previous page" title="Previous page" aria-disabled={page <= 1 || undefined} onClick={page <= 1 ? undefined : () => onPageChange(page - 1)} className={cn(STEP, 'bg-surface-base hover:bg-surface-sunken')}><ChevronLeftIcon size="xl" /></button>
      <button type="button" aria-label="Next page" title="Next page" aria-disabled={!hasNext || undefined} onClick={hasNext ? () => onPageChange(page + 1) : undefined} className={cn(STEP, 'bg-accent-primary text-content-inverse')}><ChevronRightIcon size="xl" /></button>
    </nav>
  );
  return (
    <div className="@container w-full font-sans">
      {known && totalPages > 1 ? (
        <PagerChart
          shape={shape ?? plainShape(totalPages)} page={page} totalPages={totalPages} weight="strong" label={`${label}, drag to a page`}
          onPageChange={onPageChange} onDraft={setDraft} onOver={setOver} stretch={stretch} onStretch={onStretch} before={figure} after={steps}
        />
      ) : (
        <div className="grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)_auto]">
          {figure}
          <div className="order-last col-span-2 min-w-0 @2xl:order-none @2xl:col-span-1">{!known && <OpenTrack page={page} hasNext={hasNext} />}</div>
          {steps}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-3">
          <p role="status" className="flex items-center gap-x-2 tabular-nums text-content-secondary">
            {busy && <Spinner size="sm" label={`Loading page ${page}`} />}
            <span className="whitespace-nowrap"><b className="font-bold text-content-primary">{n((shown - 1) * pageSize + 1)}–{n(last)}</b> {total}{noun}</span>
          </p>
          {shape && known && <ChartNote shape={shape} page={draft ?? over} />}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3" data-control-size="sm">
          {tools}
          {onPageSizeChange && (
            <Select
              label="Per page" labelPlacement="beside" value={String(pageSize)} options={pageSizes.map((s) => ({ value: String(s), label: String(s) }))}
              onValueChange={(v) => onPageSizeChange(Number(v), pageForSize(page, pageSize, Number(v)))}
            />
          )}
        </div>
      </div>
    </div>
  );
}
