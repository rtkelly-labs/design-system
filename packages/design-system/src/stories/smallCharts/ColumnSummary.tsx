import { useMemo } from 'react';
import { Distribution } from './Distribution';
import { Plot } from './Plot';
import { RankedBars } from './RankedBars';
import { ShareBar } from './ShareBar';
import { axisOf, group, inOrder, plain, quantile, sayDay, tally } from './measure';
import type { Scale } from './measure';

/** A column, and how to read it. */
export interface Column extends Omit<Scale, 'type'> { key: string; label: string; type: 'number' | 'date' | 'choice' | 'text' }

export interface ColumnSummaryProps {
  column: Column;
  /** The column's values. A missing one is `undefined`, and is counted. */
  values: ReadonlyArray<string | number | undefined>;
  noun: string;
  /** `header` is one small drawing and a line of text, for over a column. `card` gives the detail. */
  size?: 'header' | 'card';
}

/** Picks the drawing from the kind of column: a distribution for numbers and dates, shares for a few values, and a count for many. */
export function ColumnSummary({ column, values, noun, size = 'header' }: ColumnSummaryProps) {
  const held = useMemo(() => values.filter((v) => v !== undefined), [values]);
  const missing = values.length - held.length;
  const measured = column.type === 'number' || column.type === 'date';
  const numbers = useMemo(() => (measured ? held.map(Number) : []), [held, measured]);
  const counts = useMemo(() => (measured ? [] : tally(held, String)), [held, measured]);
  const scale: Scale = { ...column, type: column.type === 'date' ? 'date' : 'number' };
  const say = column.format ?? (column.type === 'date' ? sayDay : plain);
  const few = !measured && counts.length <= 8;
  const parts = counts.map((c) => ({ ...c, label: c.key }));

  if (size === 'card') {
    return (
      <section aria-label={column.label} className="flex flex-col gap-3 font-sans">
        <div className="flex items-baseline justify-between gap-4"><h4 className="font-semibold">{column.label}</h4><span className="text-sm text-content-secondary">{missing ? `${plain(missing)} missing` : measured ? '' : `${plain(counts.length)} different`}</span></div>
        {measured ? <><Distribution {...scale} values={numbers} noun={noun} label={column.label} most={32} /><Distribution {...scale} view="box" values={numbers} noun={noun} label={`${column.label} in five numbers`} /></> : <RankedBars label={column.label} items={parts} most={5} />}
      </section>
    );
  }
  if (held.length === 0) return <span className="font-sans text-sm text-content-secondary">Empty</span>;
  const list = inOrder(numbers);
  const axis = measured ? axisOf(numbers, { ...scale, most: 32 }) : undefined;
  return (
    <div dir="ltr" className="flex min-w-24 flex-col gap-1 font-sans text-xs font-normal text-content-secondary">
      <span className="flex h-6 items-end">
        {axis ? <Plot kind="bars" bins={axis.bins} values={group(numbers, (v) => v, axis).map((g) => g.length)} className="border-b border-edge-default" /> : few && <span className="w-full"><ShareBar label={column.label} size="thin" legend={false} rows={[{ key: 'all', parts }]} /></span>}
      </span>
      <span className="whitespace-nowrap tabular-nums">{measured ? `${say(quantile(list, 0))} – ${say(quantile(list, 1))}` : few ? `${counts[0]!.key} ${Math.round((100 * counts[0]!.value) / held.length)}%` : `${plain(counts.length)} different`}{missing > 0 && `, ${missing} missing`}</span>
    </div>
  );
}
