/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/graph-activity/graph-activity.tsx
 * The local port removes motion and graph variables in favour of deterministic
 * rendering and the design system's semantic token classes.
 */

import type * as React from 'react';
import { cn } from '../../../lib/recipe';
import type { FigurePalette, Glyphs } from './FigureFrame';
import { activityGrid as activityGridMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels, MessagesOf } from '../../../messages/messages';
import { DAY } from '../../../constants/time';

const MAX_DAYS = 3660;
const DEFAULT_GLYPHS = ['·', '░', '▒', '▓', '█'];

function glyphsOf(glyphs?: Glyphs): readonly string[] {
  if (Array.isArray(glyphs)) return glyphs.length ? glyphs : DEFAULT_GLYPHS;
  if (glyphs === 'bar') return ['▁', '▂', '▃', '▅', '█'];
  return DEFAULT_GLYPHS;
}
function intensity(level: number, max: number): number { return level <= 0 || max <= 0 ? 0 : Math.max(1, Math.round(Math.min(1, level / max) * 4)); }
function colorClass(level: number, palette: FigurePalette = 'mono'): string {
  if (!level) return 'text-content-muted';
  if (palette === 'mono') return level <= 2 ? 'text-content-secondary' : 'text-content-primary';
  return level === 1 ? 'text-accent-secondary' : level === 2 && palette === 'multi' ? 'text-accent-tertiary' : 'text-accent-primary';
}
function renderGlyph(level: number, glyphs: readonly string[]): string { return glyphs[Math.round(Math.max(0, Math.min(4, level)) / 4 * (glyphs.length - 1))] ?? glyphs[0] ?? '·'; }

export interface ActivityDay {
  /** Calendar date in ISO `YYYY-MM-DD` form, interpreted in UTC. */
  date: string;
  /** Non-negative activity count for the date. */
  count: number;
}

export interface ActivityGridProps extends React.HTMLAttributes<HTMLElement> {
  /** Dated counts used to derive the contribution grid. */
  data: ActivityDay[];
  /** First weekday in each column: Sunday (0) or Monday (1). */
  weekStartsOn?: 0 | 1;
  /** Optional upper bound for intensity scaling. */
  max?: number;
  /** Render the less/more glyph legend. */
  legend?: boolean;
  /** Glyph set name or custom glyph sequence. */
  glyphs?: Glyphs;
  /** Accent palette used for intensity levels. */
  palette?: FigurePalette;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'activityGrid'>;
  /** Additional classes for the renderer root. */
  className?: string;
}

interface Cell { date: string; count: number; inRange: boolean }

function parseDate(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(Number(y), Number(m) - 1, Number(d));
  return date.getUTCFullYear() === Number(y) && date.getUTCMonth() === Number(m) - 1 && date.getUTCDate() === Number(d) ? date.getTime() : null;
}

function iso(time: number): string { return new Date(time).toISOString().slice(0, 10); }

function dailyCounts(data: ActivityDay[]): ActivityDay[] {
  const counts = new Map<string, number>();
  for (const item of data) {
    if (parseDate(item.date) === null) continue;
    const count = Number.isFinite(item.count) ? Math.max(0, item.count) : 0;
    counts.set(item.date, (counts.get(item.date) ?? 0) + count);
  }
  return Array.from(counts, ([date, count]) => ({ date, count }));
}

function makeWeeks(data: ActivityDay[], weekStartsOn: 0 | 1): Cell[][] {
  const valid = data.map((item) => ({ item, time: parseDate(item.date) })).filter((entry): entry is { item: ActivityDay; time: number } => entry.time !== null);
  if (!valid.length) return [];
  const min = valid.reduce((earliest, entry) => Math.min(earliest, entry.time), Infinity);
  const max = valid.reduce((latest, entry) => Math.max(latest, entry.time), -Infinity);
  const span = Math.floor((max - min) / DAY) + 1;
  if (span > MAX_DAYS) return [];
  const first = min - ((new Date(min).getUTCDay() - weekStartsOn + 7) % 7) * DAY;
  const last = max + ((weekStartsOn + 6 - new Date(max).getUTCDay() + 7) % 7) * DAY;
  const counts = new Map(valid.map(({ item }) => [item.date, Math.max(0, Number.isFinite(item.count) ? item.count : 0)]));
  const weeks: Cell[][] = [];
  for (let time = first; time <= last; time += 7 * DAY) {
    weeks.push(Array.from({ length: 7 }, (_, offset) => {
      const dateTime = time + offset * DAY;
      const date = iso(dateTime);
      const inRange = dateTime >= min && dateTime <= max;
      return { date, count: inRange ? counts.get(date) ?? 0 : 0, inRange };
    }));
  }
  return weeks;
}

function Legend({ glyphs, palette, messages }: { glyphs: readonly string[]; palette?: FigurePalette; messages: MessagesOf<'activityGrid'> }) {
  return <p className="flex items-center gap-2 text-content-muted"><bdi>{messages.less}</bdi><span aria-hidden="true" className="flex select-none">{glyphs.map((glyph, index) => <span className={cn('w-[1ch] text-center', colorClass(Math.round(index / Math.max(glyphs.length - 1, 1) * 4), palette))} key={`${glyph}-${index}`}>{glyph}</span>)}</span><bdi>{messages.more}</bdi></p>;
}

/** Renders dated counts as a bounded, UTC-stable contribution grid. */
export function ActivityGrid({ ref, data, weekStartsOn = 0, max, legend = true, glyphs, palette, className, labels, ...rest }: ActivityGridProps & React.RefAttributes<HTMLElement>) {
  const messages = withLabels(activityGridMessages, labels);
  const valid = dailyCounts(data);
  const weeks = makeWeeks(valid, weekStartsOn);
  const total = valid.reduce((sum, item) => sum + item.count, 0);
  const summary = messages.summary({ total, dates: valid.length });
  const glyphSet = glyphsOf(glyphs);
  const peak = max == null ? valid.reduce((largest, item) => Math.max(largest, item.count), 0) : Math.max(0, max);
  // Every other row is named. A number is a day of the week, from 0 for Sunday.
  const weekdayLabels = weekStartsOn === 1 ? [1, null, 3, null, 5, null, null] : [null, 2, null, 4, null, 6, null];

  if (!valid.length || !weeks.length) return <section data-slot="activity-grid" ref={ref} aria-label={messages.label} {...rest} dir="ltr" className={cn('type-data text-content-primary', className)}><p dir="auto" className="text-content-muted">{valid.length ? messages.tooLarge : messages.empty}</p><p className="sr-only">{summary}</p></section>;

  return <section data-slot="activity-grid" ref={ref} aria-label={messages.label} {...rest} dir="ltr" className={cn('flex w-fit max-w-full min-w-0 flex-col gap-3 type-data text-content-primary', className)}>
    <p className="sr-only">{messages.summaryWithRange({ total, dates: valid.length, from: valid.reduce((a, b) => a.date < b.date ? a : b).date, to: valid.reduce((a, b) => a.date > b.date ? a : b).date })}</p>
    <div className="overflow-x-auto" role="img" aria-label={summary}>
      <div className="min-w-max">
        <div className="flex" aria-hidden="true"><span className="mr-1 w-[2em] shrink-0" />{weeks.map((week, i) => { const firstOfMonth = week.find((cell) => cell.inRange && cell.date.slice(-2) === '01'); return <span className="w-[2ch] shrink-0 text-content-muted" key={i}>{firstOfMonth ? <bdi>{messages.month({ index: Number(firstOfMonth.date.slice(5, 7)) - 1 })}</bdi> : null}</span>; })}</div>
        <div className="flex gap-1"><div className="flex w-[2em] shrink-0 flex-col" aria-hidden="true">{weekdayLabels.map((day, i) => <span className="flex h-[1.2em] items-center text-content-muted" key={i}><span className="type-note leading-none">{day == null ? null : <bdi>{messages.weekday({ day })}</bdi>}</span></span>)}</div><div className="flex gap-1">{weeks.map((week) => <div className="flex flex-col" key={week[0].date}>{week.map((cell) => { const level = cell.inRange ? intensity(cell.count, peak) : 0; return <span aria-hidden="true" title={cell.inRange ? messages.day({ date: cell.date, count: cell.count }) : undefined} className={cn('flex h-[1.2em] w-[2ch] items-center justify-center leading-none', cell.inRange ? colorClass(level, palette) : 'text-transparent')} key={cell.date}>{cell.inRange ? renderGlyph(level, glyphSet) : (glyphSet[0] ?? '·')}</span>; })}</div>)}</div></div>
      </div>
    </div>
    {legend ? <div className="flex justify-end"><Legend glyphs={glyphSet} palette={palette} messages={messages} /></div> : null}
  </section>;
}
