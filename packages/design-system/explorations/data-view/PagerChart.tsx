import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { cn } from '../../src/lib/recipe';
import type { Weight } from '../../src/lib/theme';
import type { Bin, Shape } from './shape';

const at = (x: number) => `${x * 100}%`;
const binOf = (bins: readonly Bin[], x: number) => Math.max(0, bins.findIndex((b) => x < b.x1));

/** Bars from one baseline. They stretch with the axis, so the gap between them is a share of each bar. */
function Bars({ bins, heights, top, lit, floor = 0, className }: { bins: readonly Bin[]; heights: ReadonlyArray<number | undefined>; top: number; lit?: number; floor?: number; className?: string }) {
  const gap = bins.length > 40 ? 0.12 : 0.03;
  return (
    <svg aria-hidden="true" viewBox="0 0 1 1" preserveAspectRatio="none" className={cn('block w-full', className)}>
      {bins.map((bin, i) => {
        const value = heights[i];
        if (!value || top <= 0) return null;
        const h = floor + ((1 - floor) * value) / top;
        const w = bin.x1 - bin.x0;
        return <rect key={i} x={bin.x0 + (w * gap) / 2} width={w * (1 - gap)} y={1 - h} height={h} className={i === lit ? 'fill-accent-primary' : 'fill-edge-default'} />;
      })}
    </svg>
  );
}

export interface Stretch { from: number; to: number }

export interface PagerChartProps {
  shape: Shape;
  page: number;
  totalPages: number;
  weight?: Weight;
  label: string;
  onPageChange: (page: number) => void;
  /** The page under the pointer while it is dragged, before the page turns. */
  onDraft?: (page: number | null) => void;
  /** The page under a resting pointer. */
  onOver?: (page: number | null) => void;
  /** A run of bins to set against the others. */
  stretch?: Stretch | null;
  onStretch?: (stretch: Stretch | null) => void;
  /** Beside the chart, on its own row of the grid: the page figure, and the buttons. */
  before?: ReactNode;
  /** Without columns at its sides. */
  bare?: boolean;
  after?: ReactNode;
}

/**
 * The result, drawn along the axis the pager moves on. Press or drag the top part to turn the page.
 * Drag across the lanes to mark a stretch. A native slider does the first from the keyboard, and the
 * edges of the stretch are sliders too.
 */
export function PagerChart({ shape, page, totalPages, weight = 'quiet', label, onPageChange, onDraft, onOver, stretch, onStretch, bare, before, after }: PagerChartProps) {
  const strong = weight === 'strong';
  const { bins, main, lanes, ticks } = shape;
  const axis = useRef<HTMLDivElement>(null);
  const [draft, setDraftState] = useState<number | null>(null);
  const [over, setOverState] = useState<number | null>(null);
  const grip = useRef<{ kind: 'page' | 'stretch' | 'edge'; anchor: number; moved: boolean } | null>(null);
  const setDraft = (to: number | null) => { setDraftState(to); onDraft?.(to); };
  const setOver = (to: number | null) => { setOverState(to); onOver?.(to === null ? null : shape.pageAt(to)); };
  const shown = draft ?? page;
  const extent = shape.extent(shown);
  const lit = over === null ? shape.binAt(shown) : binOf(bins, over);
  const perPage = shape.across === 'pages' && main.kind === 'bars';

  const place = (e: PointerEvent) => { const box = axis.current!.getBoundingClientRect(); return Math.min(0.9999, Math.max(0, (e.clientX - box.left) / box.width)); };
  const settle = (to = draft) => { setDraft(null); if (to !== null && to !== page) onPageChange(to); };
  const grab = (kind: 'page' | 'stretch') => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const x = place(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { kind, anchor: binOf(bins, x), moved: false };
    if (kind === 'page') setDraft(shape.pageAt(x));
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const x = place(e);
    const held = grip.current;
    if (!held) { if (e.pointerType === 'mouse') setOver(x); return; }
    setOver(null);
    if (held.kind === 'page') { setDraft(shape.pageAt(x)); return; }
    const bin = binOf(bins, x);
    if (bin !== held.anchor || held.kind === 'edge') held.moved = true;
    if (held.moved) onStretch?.({ from: Math.min(held.anchor, bin), to: Math.max(held.anchor, bin) });
  };
  const drop = (e: PointerEvent<HTMLElement>) => {
    const held = grip.current;
    grip.current = null;
    if (held?.kind === 'page') settle(shape.pageAt(place(e)));
    // A press that did not travel means "go here", as it does above.
    else if (held?.kind === 'stretch' && !held.moved) onPageChange(shape.pageAt(place(e)));
  };
  const cancel = () => { grip.current = null; setDraft(null); };
  const watch = { onPointerMove: move, onPointerUp: drop, onPointerCancel: cancel, onPointerLeave: () => setOver(null) };

  const nudge = (edge: 'from' | 'to') => (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!stretch || by === undefined) { if (e.key === 'Escape') onStretch?.(null); return; }
    e.preventDefault();
    const to = stretch[edge] + by;
    if (edge === 'from' ? to < 0 || to > stretch.to : to >= bins.length || to < stretch.from) return;
    onStretch?.({ ...stretch, [edge]: to });
  };
  const edge = (which: 'from' | 'to') => {
    const x = which === 'from' ? bins[stretch!.from]!.x0 : bins[stretch!.to]!.x1;
    return (
      <div
        role="slider" tabIndex={0} aria-label={which === 'from' ? 'Start of the stretch' : 'End of the stretch'} aria-valuemin={1} aria-valuemax={bins.length} aria-valuenow={stretch![which] + 1}
        aria-valuetext={shape.rowSays(which === 'from' ? bins[stretch!.from]!.from : Math.max(0, bins[stretch!.to]!.to - 1)) || `Part ${stretch![which] + 1} of ${bins.length}`}
        onKeyDown={nudge(which)}
        onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); grip.current = { kind: 'edge', anchor: stretch![which === 'from' ? 'to' : 'from'], moved: true }; }}
        className="pointer-events-auto absolute inset-y-0 z-10 flex w-6 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center before:absolute before:inset-y-0 before:w-0.5 before:bg-content-primary after:relative after:h-5 after:w-2 after:bg-content-primary"
        style={{ left: at(x) }}
      />
    );
  };

  const cross = over !== null && <span className="pointer-events-none absolute inset-y-0 w-px bg-content-primary" style={{ left: at(over) }} />;
  const dim = stretch && (
    <>
      <span className="pointer-events-none absolute inset-y-0 left-0 bg-surface-base/75" style={{ width: at(bins[stretch.from]!.x0) }} />
      <span className="pointer-events-none absolute inset-y-0 right-0 bg-surface-base/75" style={{ width: at(1 - bins[stretch.to]!.x1) }} />
    </>
  );
  // The chart and its lanes share these columns, so a page is at the same place in all of them.
  const columns = !bare && '@2xl:grid-cols-[var(--lead)_minmax(0,1fr)_var(--tail)]';
  // Level with the chart, rather than with the ticks under it.
  const level = ticks.length > 0 ? '@2xl:pb-5' : undefined;
  const sides = { '--lead': strong ? `max(10rem, ${String(totalPages).length * 3 + 1 + (String(totalPages).length + 3) * 0.7}rem)` : '10rem', '--tail': strong ? '9.25rem' : '4rem' } as CSSProperties;
  return (
    <div style={sides}>
      <div className={cn('grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-4', columns)}>
        {before ? <div className={level}>{before}</div> : !bare && <span className="hidden @2xl:block" />}
        <div className={cn('order-last col-span-2 min-w-0 @2xl:order-none', !bare && '@2xl:col-span-1')}>
          <div
            ref={axis} data-chart="main" onPointerDown={grab('page')} {...watch}
            className={cn('relative cursor-ew-resize touch-pan-y border-edge-strong select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-accent-primary', strong ? 'h-16 border-b-2' : 'h-9 border-b')}
          >
            {main.kind === 'bars'
              ? <Bars bins={bins} heights={main.heights} top={Math.max(...main.heights)} lit={perPage ? lit : undefined} floor={perPage ? 0.1 : 0.03} className="h-full" />
              : main.blocks.map((b) => (
                <span key={`${b.label}${b.x0}`} className="absolute inset-y-0 border-r-2 border-surface-base bg-surface-sunken" style={{ left: at(b.x0), width: at(b.x1 - b.x0) }}>
                  {/* A name that does not fit wraps under the edge and is not seen, so it is never cut short. */}
                  <span className="flex h-6 flex-wrap overflow-hidden text-sm leading-6"><span className="h-6 w-px" /><span className="px-1.5 whitespace-nowrap">{b.label}</span></span>
                </span>
              ))}
            {/* Under the names, when there are names. */}
            {!perPage && <span className={cn('absolute bottom-0 min-w-1 bg-accent-primary', main.kind === 'blocks' ? 'top-6' : 'top-0')} style={{ left: `min(${at(extent[0])}, calc(100% - 4px))`, width: at(Math.max(0, extent[1] - extent[0])) }} />}
            {dim}{cross}
            <input
              type="range" min={1} max={totalPages} value={shown} aria-label={label} aria-valuetext={[`Page ${shown} of ${totalPages}`, shape.landmark(shown) && `from ${shape.landmark(shown)}`].filter(Boolean).join(', ')}
              onChange={(e) => setDraft(Number(e.target.value))} onKeyUp={() => settle()} onBlur={() => settle()}
              className="pointer-events-none absolute inset-0 m-0 size-full appearance-none opacity-0"
            />
          </div>
          {ticks.length > 0 && (
            <div aria-hidden="true" className="relative h-5 text-xs leading-5 whitespace-nowrap text-content-secondary tabular-nums">
              {ticks.map((t, i) => <span key={t.x} className={cn('absolute border-l border-edge-default pl-1', i % 2 === 1 && 'hidden @md:inline')} style={{ left: at(t.x) }}>{t.label}</span>)}
            </div>
          )}
        </div>
        {after ? <div className={level}>{after}</div> : !bare && <span className="hidden @2xl:block" />}
      </div>
      {(lanes.length > 0 || stretch) && (
        <div className="relative mt-2">
          <dl className={lanes.length === 0 ? 'h-8' : undefined}>
            {lanes.map((lane) => {
              const value = lane.points[lit];
              return (
                <div key={lane.key} className={cn('grid grid-cols-[1fr_auto] items-end gap-x-6 text-sm', columns)}>
                  <dt className="mt-1.5 whitespace-nowrap @2xl:mt-0 @2xl:leading-7"><span className="text-content-secondary">{lane.field}</span>{lane.value && <> <b className="font-semibold">{lane.value}</b></>}</dt>
                  <dd className="tabular-nums @2xl:order-last @2xl:leading-7"><b className="font-semibold">{value === undefined ? '–' : lane.say(value)}</b></dd>
                  <dd aria-hidden="true" data-lane={lane.key} className="col-span-2 flex h-7 items-end border-b border-edge-default @2xl:col-span-1"><Bars bins={bins} heights={lane.points} top={lane.top} lit={lit} className="h-5.5" /></dd>
                </div>
              );
            })}
          </dl>
          {/* One surface over all of the lanes, so a drag can start on any of them. */}
          {onStretch && (
            <div data-chart="lanes" onPointerDown={grab('stretch')} {...watch} className="absolute inset-0 cursor-crosshair touch-pan-y select-none @2xl:right-[calc(var(--tail)+1.5rem)] @2xl:left-[calc(var(--lead)+1.5rem)]">
              <span className="pointer-events-none absolute inset-y-0 min-w-0.5 bg-accent-primary/20" style={{ left: at(bins[lit]!.x0), width: at(bins[lit]!.x1 - bins[lit]!.x0) }} />
              {dim}{cross}
              {stretch && <>{edge('from')}{edge('to')}</>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** A chart by itself, with a place of its own to be at. */
export function PagerSpecimen({ shape, pages, start, label }: { shape: Shape; pages: number; start: number; label: string }) {
  const [page, setPage] = useState(start);
  const [near, setNear] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <PagerChart bare shape={shape} page={page} totalPages={pages} label={label} onPageChange={setPage} onDraft={setNear} onOver={setNear} />
      <ChartNote shape={shape} page={near} />
    </div>
  );
}

/** What a bar means, or where the page under the pointer starts. */
export function ChartNote({ shape, page }: { shape: Shape; page: number | null }) {
  const from = page !== null && shape.landmark(page);
  return <p className="text-sm text-content-secondary tabular-nums">{page === null ? shape.says : `Page ${page}${from ? `, from ${from}` : ''}`}</p>;
}
