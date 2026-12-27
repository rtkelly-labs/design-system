import { useId, useState } from 'react';
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, Popover, Select, Spinner } from '../../src';
import { cn } from '../../src/lib/recipe';
import { GoTo, n, ofHowMany, pageForSize } from './Pager';
import type { Count } from './Pager';
import type { Profile } from './profile';

/** More bars than this are too thin to see, so each one covers a few pages. */
const MOST_BARS = 72;

const STEP =
  'inline-flex h-16 w-16 cursor-pointer items-center justify-center border-2 border-edge-strong shadow-hard-md focus-visible:relative focus-visible:z-10 '
  + 'active:translate-x-1 active:translate-y-1 active:shadow-none '
  + 'aria-disabled:translate-0 aria-disabled:cursor-not-allowed aria-disabled:border-edge-default aria-disabled:bg-surface-sunken aria-disabled:text-content-muted aria-disabled:shadow-none';

/** Every page as a bar, over a native slider: click, drag, or use the arrow keys. The page turns on release. */
function Track({ page, shown, totalPages, profile, label, onDraft, onPageChange }: {
  page: number; shown: number; totalPages: number; profile?: Profile; label: string; onDraft: (page: number | null) => void; onPageChange: (page: number) => void;
}) {
  const bars = Math.min(totalPages, MOST_BARS);
  const barOf = (p: number) => Math.floor(((p - 1) * bars) / totalPages);
  const tall = Array.from({ length: bars }, () => 0);
  profile?.values.forEach((value, i) => { tall[barOf(i + 1)] = Math.max(tall[barOf(i + 1)]!, value); });
  const top = Math.max(...tall);
  const settle = () => { onDraft(null); if (shown !== page) onPageChange(shown); };
  return (
    <div className="relative h-16 border-b-2 border-edge-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-accent-primary">
      <div aria-hidden="true" className={cn('flex h-full items-end', bars > 40 ? 'gap-px' : 'gap-0.5')}>
        {tall.map((value, i) => (
          <span
            key={i} style={{ height: `${top > 0 ? 10 + (90 * value) / top : i === barOf(shown) ? 100 : 45}%` }}
            className={cn('min-w-0 flex-1', i === barOf(shown) ? 'bg-accent-primary' : 'bg-edge-default')}
          />
        ))}
      </div>
      <input
        type="range" min={1} max={totalPages} value={shown} aria-label={label} aria-valuetext={[`Page ${shown} of ${totalPages}`, profile?.landmark?.(shown)].filter(Boolean).join(', ')}
        onChange={(e) => onDraft(Number(e.target.value))} onPointerUp={settle} onKeyUp={settle} onBlur={settle}
        className="absolute inset-0 m-0 size-full cursor-ew-resize appearance-none opacity-0 [&::-moz-range-thumb]:w-1 [&::-webkit-slider-thumb]:h-16 [&::-webkit-slider-thumb]:w-1 [&::-webkit-slider-thumb]:appearance-none"
      />
    </div>
  );
}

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

export interface LoudFootProps {
  page: number;
  totalPages?: number;
  hasNext: boolean;
  pageSize: number;
  count: Count;
  noun: string;
  busy: boolean;
  profile?: Profile;
  label?: string;
  pageSizes: readonly number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number, page: number) => void;
}

/** The loud foot: the page as a figure, all of the pages as a drawing, and one filled button that goes on. */
export function LoudFoot({ page, totalPages, hasNext, pageSize, count, noun, busy, profile, label = 'Pages', pageSizes, onPageChange, onPageSizeChange }: LoudFootProps) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? page;
  const known = totalPages !== undefined;
  const last = known ? Math.min(shown * pageSize, (count as { rows: number }).rows) : shown * pageSize;
  const empty = count !== 'unknown' && count.rows === 0;
  if (empty) return null;
  return (
    <div className="@container w-full font-sans">
      <div className="grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div className="flex items-end gap-2 leading-none tabular-nums" style={known ? { minWidth: `calc(${String(totalPages).length} * 3rem + ${n(totalPages).length + 3} * 0.7rem)` } : undefined}>
          {known && totalPages > 1 ? (
            <Popover
              title="Go to page" align="start"
              trigger={<button type="button" aria-label={`Page ${page} of ${totalPages}. Go to another page`} className="cursor-pointer text-[5.5rem] leading-[4rem] font-bold tracking-tight hover:text-accent-primary aria-expanded:text-accent-primary">{shown}</button>}
            >
              <GoTo totalPages={totalPages} page={page} onPageChange={onPageChange} />
            </Popover>
          ) : <span className="text-[5.5rem] leading-[4rem] font-bold tracking-tight">{shown}</span>}
          <span className="text-lg font-semibold whitespace-nowrap text-content-secondary">{known ? `of ${n(totalPages)}` : 'so far'}</span>
        </div>
        <div className="order-last col-span-2 min-w-0 @2xl:order-none @2xl:col-span-1">
          {!known ? <OpenTrack page={page} hasNext={hasNext} /> : totalPages > 1 && <Track page={page} shown={shown} totalPages={totalPages} profile={profile} label={`${label}, drag to a page`} onDraft={setDraft} onPageChange={onPageChange} />}
        </div>
        <nav aria-label={label} className="flex gap-3 pr-1 pb-1">
          <button type="button" aria-label="Previous page" title="Previous page" aria-disabled={page <= 1 || undefined} onClick={page <= 1 ? undefined : () => onPageChange(page - 1)} className={cn(STEP, 'bg-surface-base hover:bg-surface-sunken')}><ChevronLeftIcon size="xl" /></button>
          <button type="button" aria-label="Next page" title="Next page" aria-disabled={!hasNext || undefined} onClick={hasNext ? () => onPageChange(page + 1) : undefined} className={cn(STEP, 'bg-accent-primary text-content-inverse')}><ChevronRightIcon size="xl" /></button>
        </nav>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p role="status" className="flex flex-wrap items-center gap-x-2 tabular-nums text-content-secondary">
          {busy && <Spinner size="sm" label={`Loading page ${page}`} />}
          <span className="whitespace-nowrap"><b className="font-bold text-content-primary">{n((shown - 1) * pageSize + 1)}–{n(last)}</b> {ofHowMany(count, noun)}</span>
          {profile && known && <span className="flex items-center gap-1 text-sm">{draft !== null && profile.landmark ? <><ArrowRightIcon size="sm" /> {profile.landmark(shown)}</> : profile.says}</span>}
        </p>
        {onPageSizeChange && (
          <Select
            label="Per page" labelPlacement="beside" size="sm" value={String(pageSize)} options={pageSizes.map((s) => ({ value: String(s), label: String(s) }))}
            onValueChange={(v) => onPageSizeChange(Number(v), pageForSize(page, pageSize, Number(v)))}
          />
        )}
      </div>
    </div>
  );
}
