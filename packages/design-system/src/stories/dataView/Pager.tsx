import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Button, ChevronLeftIcon, ChevronRightIcon, Input, MoreIcon, Popover, Select, Spinner } from '../..';
import { cn } from '../../lib/recipe';
import { plain as n } from '../smallCharts/measure';
import { LoudFoot } from './LoudPager';
import type { Weight } from '../../lib/theme';
import { ChartNote, PagerChart } from './PagerChart';
import type { Stretch } from './PagerChart';
import type { Shape } from './shape';
import { paginationRange } from '../../components/paginationRange';

/** How many rows there are, and how well that is known. */
export type Count = { rows: number; as: 'exact' | 'at-least' | 'about' } | 'unknown';

/** The page that holds the first row now on screen, once pages are another size. */
export const pageForSize = (page: number, from: number, to: number) => Math.floor(((page - 1) * from) / to) + 1;

// Every cell carries a bar on its top edge, and the strip sits on the table's bottom rule, so the
// current page is a thicker piece of that rule.
const CELL =
  'inline-flex h-full min-w-(--cell) items-center justify-center border-t-[3px] border-transparent px-2 pb-[3px] tabular-nums transition-colors motion-reduce:transition-none '
  + 'focus-visible:relative focus-visible:z-10';
const LIVE = 'cursor-pointer text-content-secondary hover:border-edge-default hover:text-content-primary';
const OFF = 'cursor-not-allowed text-content-muted opacity-50';
const STRIP = '-mt-px inline-flex h-control items-stretch text-control';

interface StepProps {
  page: number;
  /** Left out when the last page is not known. */
  totalPages?: number;
  hasNext: boolean;
  onPageChange: (page: number) => void;
}

function End({ to, off, label, children, onPageChange }: { to: number; off: boolean; label: string; children: ReactNode; onPageChange: (page: number) => void }) {
  return (
    <button type="button" aria-label={label} title={label} aria-disabled={off || undefined} onClick={off ? undefined : () => onPageChange(to)} className={cn(CELL, 'min-w-control px-0', off ? OFF : LIVE)}>
      {children}
    </button>
  );
}

export function GoTo({ totalPages, page, onPageChange, onDone }: { totalPages: number; page: number; onPageChange: (page: number) => void; onDone?: () => void }) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  // Opened to type a number, so the number is where it starts, and not the cross.
  useEffect(() => field.current?.focus(), []);
  const wanted = Number(text);
  const bad = text !== '' && !(Number.isInteger(wanted) && wanted >= 1 && wanted <= totalPages);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text === '' || bad) return;
    onPageChange(wanted);
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="flex flex-col items-start gap-2">
      <Input ref={field} label={`Page number, 1 to ${n(totalPages)}`} size="sm" inputMode="numeric" autoComplete="off" value={text} placeholder={String(page)} error={bad ? `There is no page ${text}.` : undefined} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" size="sm">Go</Button>
    </form>
  );
}

function Gap({ totalPages, page, onPageChange, label }: { totalPages: number; page: number; onPageChange: (page: number) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      title="Go to page" align="center" open={open} onOpenChange={setOpen}
      trigger={<button type="button" aria-label={label} title="Go to page" className={cn(CELL, LIVE, 'aria-expanded:border-edge-default')}><MoreIcon size="sm" /></button>}
    >
      <GoTo totalPages={totalPages} page={page} onPageChange={onPageChange} onDone={() => setOpen(false)} />
    </Popover>
  );
}

/** The quiet strip: page numbers with no frame. Each cell is as wide as the longest number, so nothing moves as pages turn. */
export function Pager({ page, totalPages, hasNext, onPageChange, label = 'Pages', compact = false }: StepProps & { label?: string; compact?: boolean }) {
  const known = totalPages !== undefined;
  const cell = { '--cell': `max(var(--ds-control-height), ${String(totalPages ?? page + 1).length}ch + 18px)` } as React.CSSProperties;
  const current = 'border-accent-primary font-bold text-content-primary';
  const list = known ? paginationRange(totalPages, page) : [...(page > 3 ? [1, 'ellipsis-start' as const] : []), ...[page - 2, page - 1, page].filter((p) => p >= 1)];
  return (
    <nav aria-label={label}>
      <ul className={STRIP} style={cell}>
        <li><End to={page - 1} off={page <= 1} label="Previous page" onPageChange={onPageChange}><ChevronLeftIcon size="md" /></End></li>
        {compact ? (
          <li className="inline-flex items-stretch">
            {known ? (
              <Popover
                title="Go to page" align="center"
                trigger={<button type="button" aria-label={`Page ${page} of ${totalPages}. Go to another page`} className={cn(CELL, LIVE, 'px-control whitespace-nowrap')}>{n(page)} of {n(totalPages)}</button>}
              >
                <GoTo totalPages={totalPages} page={page} onPageChange={onPageChange} />
              </Popover>
            ) : <span className={cn(CELL, 'px-control whitespace-nowrap')}>Page {n(page)}</span>}
          </li>
        ) : list.map((item) => (
          <li key={item}>
            {typeof item !== 'number' ? (
              known ? <Gap totalPages={totalPages} page={page} onPageChange={onPageChange} label={item === 'ellipsis-start' ? 'Earlier pages. Go to page' : 'Later pages. Go to page'} />
                : <span aria-hidden="true" className={cn(CELL, 'text-content-muted')}><MoreIcon size="sm" /></span>
            ) : (
              <button type="button" aria-label={`Page ${item}`} aria-current={item === page ? 'page' : undefined} onClick={item === page ? undefined : () => onPageChange(item)} className={cn(CELL, item === page ? current : LIVE)}>
                {item}
              </button>
            )}
          </li>
        ))}
        <li><End to={page + 1} off={!hasNext} label="Next page" onPageChange={onPageChange}><ChevronRightIcon size="md" /></End></li>
      </ul>
    </nav>
  );
}

export function ofHowMany(count: Count, noun: string): string {
  if (count === 'unknown') return noun;
  return { exact: `of ${n(count.rows)} ${noun}`, 'at-least': `of ${n(count.rows)}+ ${noun}`, about: `of about ${n(count.rows)} ${noun}` }[count.as];
}

export interface TablePagerProps {
  page: number;
  pageSize: number;
  count: Count;
  /** Needed only when the count is not exact. */
  hasNext?: boolean;
  onPageChange: (page: number) => void;
  /** Called with the new size, and the page that keeps the first row on screen where it is. */
  onPageSizeChange?: (size: number, page: number) => void;
  pageSizes?: readonly number[];
  /** What the rows are: `runs`. */
  noun?: string;
  /** The rows on screen are the last page's while the next one loads. */
  busy?: boolean;
  label?: string;
  weight?: Weight;
  /** The result to draw. Without it the quiet pager has no chart, and the loud one draws its pages as bars of one height. */
  shape?: Shape;
  /** A stretch of the chart to set against the rest. */
  stretch?: Stretch | null;
  onStretch?: (stretch: Stretch | null) => void;
  /** Controls for the chart. */
  tools?: ReactNode;
}

export function PageSize({ page, pageSize, pageSizes, onPageSizeChange }: Pick<TablePagerProps, 'page' | 'pageSize' | 'onPageSizeChange'> & { pageSizes: readonly number[] }) {
  return onPageSizeChange && (
    <Select
      label="Per page" labelPlacement="beside" size="sm" value={String(pageSize)} options={pageSizes.map((s) => ({ value: String(s), label: String(s) }))}
      onValueChange={(v) => onPageSizeChange(Number(v), pageForSize(page, pageSize, Number(v)))}
    />
  );
}

/** The foot of a table: which rows these are, how many to a page, and the way to the others. */
export function TablePager({ page, pageSize, count, hasNext, onPageChange, onPageSizeChange, pageSizes = [10, 25, 50], noun = 'rows', busy = false, label, weight = 'quiet', shape, stretch, onStretch, tools }: TablePagerProps) {
  const [near, setNear] = useState<number | null>(null);
  const exact = count !== 'unknown' && count.as === 'exact';
  const totalPages = exact ? Math.max(1, Math.ceil(count.rows / pageSize)) : undefined;
  const more = exact ? page < totalPages! : hasNext ?? true;
  const from = (page - 1) * pageSize + 1;
  const to = exact ? Math.min(page * pageSize, count.rows) : page * pageSize;
  const pager = { page, totalPages, hasNext: more, onPageChange, label };
  if (weight === 'strong') return <LoudFoot {...pager} count={count} pageSize={pageSize} noun={noun} busy={busy} shape={shape} stretch={stretch} onStretch={onStretch} tools={tools} pageSizes={pageSizes} onPageSizeChange={onPageSizeChange} />;
  return (
    <div className="@container w-full border-t border-edge-default font-sans text-sm" data-control-size="sm">
      <div className="flex min-h-control flex-wrap items-center justify-between gap-x-6">
        <p role="status" className="flex items-center gap-2 tabular-nums text-content-secondary">
          {busy ? <Spinner size="sm" label={`Loading page ${page}`} /> : null}
          {exact && count.rows === 0 ? `No ${noun}` : <span className="whitespace-nowrap"><b className="font-semibold text-content-primary">{n(from)}–{n(to)}</b> {ofHowMany(count, noun)}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <PageSize page={page} pageSize={pageSize} pageSizes={pageSizes} onPageSizeChange={onPageSizeChange} />
          {(totalPages === undefined || totalPages > 1) && (
            <>
              <div className="hidden @2xl:block"><Pager {...pager} /></div>
              <div className="@2xl:hidden"><Pager {...pager} compact /></div>
            </>
          )}
        </div>
      </div>
      {shape && totalPages !== undefined && totalPages > 1 && (
        <div className="pt-3">
          <PagerChart shape={shape} page={page} totalPages={totalPages} label={`${label ?? 'Pages'}, drag to a page`} onPageChange={onPageChange} onDraft={setNear} onOver={setNear} stretch={stretch} onStretch={onStretch} before={<p className="text-sm">{shape.by}</p>} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2"><ChartNote shape={shape} page={near} />{tools && <div className="flex gap-2">{tools}</div>}</div>
        </div>
      )}
    </div>
  );
}
