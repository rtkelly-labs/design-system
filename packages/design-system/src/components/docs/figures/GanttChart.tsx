/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/graph-gantt/graph-gantt.tsx
 * The local port uses calendar dates, bounded deterministic rendering, and
 * the design system's semantic token classes.
 */

import type * as React from 'react';
import { formatDateTime } from '../../../lib/format';
import { cn } from '../../../lib/recipe';
import { ganttChart as ganttChartMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';
import { DAY } from '../../../constants/time';

const MAX_RANGE_DAYS = 3660;
const MAX_COLUMNS = 120;

export interface GanttItem {
  label: string;
  /** Inclusive calendar start date in ISO `YYYY-MM-DD` form. */
  start: string;
  /** Inclusive calendar end date in ISO `YYYY-MM-DD` form. */
  end: string;
  /** Fraction completed, from 0 to 1. */
  complete?: number;
}

export interface GanttChartProps extends React.HTMLAttributes<HTMLElement> {
  /** Dated work items. Invalid or out-of-range items are omitted. */
  items: GanttItem[];
  /** Explicit displayed bounds. Defaults to the earliest start and latest end. */
  range?: { start: string; end: string };
  /** Number of character cells used to draw each bar. Clamped to 1–120. */
  columns?: number;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'ganttChart'>;
  /** The locale dates are written for. English when left out, so a server and a browser write the same. */
  locale?: string;
  /** Additional classes for the renderer root. */
  className?: string;
}

function parseDate(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]); const m = Number(match[2]); const d = Number(match[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(y, m - 1, d);
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.getTime() : null;
}
function iso(time: number): string { return new Date(time).toISOString().slice(0, 10); }
function shortDate(time: number, locale?: string): string { return formatDateTime(time, locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }); }

/** The widths of the chart, in rem, at which more of its dates are shown. Whole class names, so that Tailwind finds them. */
const WIDTHS = [
  [8, ''],
  [10, 'hidden @min-[10rem]:block'],
  [12, 'hidden @min-[12rem]:block'],
  [14, 'hidden @min-[14rem]:block'],
  [17, 'hidden @min-[17rem]:block'],
  [20, 'hidden @min-[20rem]:block'],
  [24, 'hidden @min-[24rem]:block'],
  [29, 'hidden @min-[29rem]:block'],
  [35, 'hidden @min-[35rem]:block'],
  [42, 'hidden @min-[42rem]:block'],
  [50, 'hidden @min-[50rem]:block'],
  [60, 'hidden @min-[60rem]:block'],
  [72, 'hidden @min-[72rem]:block'],
] as const;
/** Room for a date such as `Mar 23` at the largest text a reader can choose, and a space after it, in rem. */
const LABEL = 3.4;

/** A date this near the end is drawn to the left of its place, so it stays inside the chart. */
const atTheEnd = (cell: number, cells: number) => cell > cells * 0.84;

/** Leaves out the dates that would print over another, at each width: the chart cannot measure itself on a server. */
function labelsThatFit(labels: Map<number, { label: string; from: string }>, cells: number): void {
  const all = [...labels.keys()].sort((a, b) => a - b);
  const shown = new Set<number>();
  for (const [width, from] of WIDTHS) {
    const left = (cell: number) => (atTheEnd(cell, cells) ? ((cell + 1) / cells) * width - LABEL : (cell / cells) * width);
    for (const cell of all) {
      if (shown.has(cell) || [...shown].some((other) => Math.abs(left(other) - left(cell)) < LABEL)) continue;
      shown.add(cell);
      labels.get(cell)!.from = from;
    }
  }
  for (const cell of all) if (!shown.has(cell)) labels.delete(cell);
}

/** Renders a dated schedule on a bounded, fixed-cell calendar scale. */
export function GanttChart({ ref, items, range, columns = 48, className, labels, locale, ...rest }: GanttChartProps & React.RefAttributes<HTMLElement>) {
  const messages = withLabels(ganttChartMessages, labels);
  const valid = items.map((item) => ({ ...item, startTime: parseDate(item.start), endTime: parseDate(item.end) }))
    .filter((item): item is GanttItem & { startTime: number; endTime: number } => item.startTime !== null && item.endTime !== null && item.startTime <= item.endTime);
  const rangeStart = range ? parseDate(range.start) : (valid.length ? Math.min(...valid.map((item) => item.startTime)) : null);
  const rangeEnd = range ? parseDate(range.end) : (valid.length ? Math.max(...valid.map((item) => item.endTime)) : null);
  const days = rangeStart == null || rangeEnd == null ? 0 : Math.floor((rangeEnd - rangeStart) / DAY) + 1;
  const visible = rangeStart == null || rangeEnd == null ? [] : valid.filter((item) => item.endTime >= rangeStart && item.startTime <= rangeEnd);
  const empty = !visible.length || rangeStart == null || rangeEnd == null || rangeStart > rangeEnd || days > MAX_RANGE_DAYS;
  const cells = Math.max(1, Math.min(MAX_COLUMNS, Math.round(Number.isFinite(columns) ? columns : 48)));

  if (empty) return <section data-slot="gantt-chart" ref={ref} aria-label={messages.label} {...rest} dir="ltr" className={cn('type-data text-content-primary', className)}><p dir="auto" className="text-content-muted">{items.length ? messages.noneInRange : messages.noItems}</p><p className="sr-only">{messages.empty}</p></section>;

  const span = rangeEnd! - rangeStart! + DAY;
  const summary = messages.range({ start: iso(rangeStart!), end: iso(rangeEnd!) });
  const ticks = Array.from({ length: days }, (_, i) => rangeStart! + i * DAY)
    .filter((time) => { const day = new Date(time).getUTCDate(); return days <= 42 ? new Date(time).getUTCDay() === 1 : day === 1; });
  if (!ticks.includes(rangeStart!)) ticks.unshift(rangeStart!);
  const tickLabels = new Map<number, { label: string; from: string }>();
  for (const time of ticks) {
    const cell = Math.min(cells - 1, Math.floor((time - rangeStart!) / span * cells));
    // A short range is ticked weekly (plus its start) with dated labels; a
    // month-start tick beside "May 4" printed as "May May 4". Longer ranges
    // tick on month starts and name the month.
    const label = new Date(time).getUTCDate() === 1 && days > 42
      ? formatDateTime(time, locale, { month: 'short', timeZone: 'UTC' })
      : shortDate(time, locale);
    tickLabels.set(cell, { label, from: '' });
  }
  labelsThatFit(tickLabels, cells);

  return <section data-slot="gantt-chart" ref={ref} aria-label={messages.label} {...rest} dir="ltr" className={cn('flex min-w-0 flex-col gap-3 type-data text-content-primary', className)}>
    <p className="sr-only">{summary}</p>
    {/* One grid for the rows and the dates: the names take what they need, up to two fifths. */}
    <div className="grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-3">
      <ul aria-label={messages.items} className="col-span-full grid grid-cols-subgrid gap-y-2">
        {visible.map((item, row) => {
          const start = Math.max(rangeStart!, item.startTime);
          const end = Math.min(rangeEnd! + DAY, item.endTime + DAY);
          const from = Math.max(0, Math.floor((start - rangeStart!) / span * cells));
          const to = Math.min(cells, Math.max(from + 1, Math.ceil((end - rangeStart!) / span * cells)));
          const width = Math.max(1, to - from);
          const hasProgress = item.complete != null && Number.isFinite(item.complete);
          const progress = hasProgress ? Math.max(0, Math.min(1, item.complete!)) : 1;
          const done = Math.round(width * progress);
          return <li aria-label={messages.item({ label: item.label, start: item.start, end: item.end, percent: hasProgress ? Math.round(progress * 100) : undefined })} className="col-span-full grid grid-cols-subgrid items-center" key={`${item.label}-${item.start}-${row}`}>
            <span dir="auto" className="wrap-anywhere">{item.label}</span><span aria-hidden="true" className="flex min-w-0 select-none">{Array.from({ length: cells }, (_, index) => { const inside = index >= from && index < to; const completed = inside && index < from + done; return <span className={cn('min-w-0 flex-1 overflow-hidden text-center', completed ? 'text-accent-primary' : inside ? 'text-content-secondary' : 'text-content-muted')} key={index}>{completed ? '█' : inside ? '░' : '·'}</span>; })}</span>
          </li>;
        })}
      </ul>
      <div aria-hidden="true" className="col-span-full grid grid-cols-subgrid"><span />
        <div className="@container flex h-[2.5em] border-t border-dashed border-edge-subtle">{Array.from({ length: cells }, (_, index) => <span className="relative min-w-0 flex-1" key={index}>{tickLabels.has(index) ? <span dir="auto" className={cn('absolute top-1 whitespace-nowrap type-note text-content-secondary', atTheEnd(index, cells) ? 'right-0' : 'left-0', tickLabels.get(index)!.from)}>{tickLabels.get(index)!.label}</span> : null}</span>)}</div>
      </div>
    </div>
  </section>;
}
