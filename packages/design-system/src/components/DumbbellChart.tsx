'use client';

import type { HTMLAttributes, RefAttributes } from 'react';
import { ChartEmpty } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { change, inFull } from '../lib/chartText';
import { MarkKey } from '../lib/MarkKey';
import { recipe } from '../lib/recipe';
import { RowChart, type RowPlot } from '../lib/RowChart';
import { dumbbellChart as dumbbellChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** The side of a mark. */
const MARK = 10;

const dumbbellChart = recipe({ extend: chartParts });

const FILLS = { from: 'fill-surface-base stroke-content-primary', to: 'fill-accent-primary stroke-accent-primary' };

export interface DumbbellChartRow {
  /** Each row's is its own. */
  label: string;
  /** `null` where it is not known. */
  from: number | null;
  to: number | null;
}

export interface DumbbellChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What the numbers are of, for a screen reader: `Load time by page, before and after`. */
  label: string;
  /** From the top. Put them in an order that says something, such as by how much they changed. */
  rows: readonly DumbbellChartRow[];
  /** What the hollow square is: `Before`, `2025`, `Plan`. */
  fromLabel: string;
  /** What the filled square is: `After`, `2026`, `Actual`. */
  toLabel: string;
  /** What the axis measures, written at its end: `Seconds`. */
  valueLabel?: string;
  /** What the axis runs between. Default: the numbers, and not from zero. */
  valueDomain?: readonly [min: number, max: number];
  /** How a number is written. Default: as `12.8k` on the axis, and in full where it is read out. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'dumbbellChart'>;
}

/**
 * Two numbers for each name, and how far apart they are: before and after, plan and actual, one group and another. The
 * line between them is what is read, so the axis does not have to start at zero as it does under a bar.
 *
 * The chart is one tab stop, and Up, Down, Home and End go through its rows.
 *
 * For more than two numbers for each name use `BarChart` with `series`, or `TimeSeriesChart` when they are moments.
 *
 * @example
 * ```tsx
 * <DumbbellChart
 *   label="Load time by page, before and after"
 *   fromLabel="Before"
 *   toLabel="After"
 *   valueLabel="Seconds"
 *   rows={[
 *     { label: 'Search', from: 3.1, to: 1.4 },
 *     { label: 'Home', from: 1.2, to: 1.3 },
 *   ]}
 * />
 * ```
 */
export function DumbbellChart({ ref, label, rows, fromLabel, toLabel, valueLabel, valueDomain, formatValue, labels, className, ...props }: DumbbellChartProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('dumbbellChart', dumbbellChartMessages, labels);
  const locale = useLocale();
  const styles = dumbbellChart();

  const known = (value: number | null) => (value !== null && Number.isFinite(value) ? value : undefined);
  const drawn = rows.map((row) => {
    const [from, to] = [known(row.from), known(row.to)];
    return { name: row.label, from, to, by: from === undefined || to === undefined ? undefined : to - from };
  });
  const numbers = drawn.flatMap(({ from, to }) => [from, to]).filter((value) => value !== undefined);

  if (numbers.length === 0) {
    return <ChartEmpty ref={ref} data-slot="dumbbell-chart" {...props} dir="ltr" className={styles.root({ className })} styles={styles}>{messages.empty}</ChartEmpty>;
  }

  const write = inFull(locale, formatValue);
  const [low, high] = [numbers.reduce((a, b) => Math.min(a, b)), numbers.reduce((a, b) => Math.max(a, b))];
  const describe = (at: number) => {
    const { name, from, to, by } = drawn[at]!;
    if (by !== undefined) return messages.row({ name, fromLabel, from: write(from!), toLabel, to: write(to!), by: change(write)(by) });
    return from === undefined && to === undefined ? messages.none({ name }) : messages.half({ name, label: to === undefined ? fromLabel : toLabel, value: write((from ?? to)!) });
  };
  const most = drawn.reduce((best, { by }, i) => (Math.abs(by ?? 0) > Math.abs(drawn[best]!.by ?? 0) ? i : best), 0);
  const finding = drawn[most]!.by ? messages.most({ row: describe(most) }) : messages.still;

  const draw = (at: number, { x, inside, clip }: RowPlot) => {
    const { from, to } = drawn[at]!;
    // The filled one is over the other when they are the same.
    return (
      <>
        {from !== undefined && to !== undefined ? <line clipPath={clip} x1={x(from)} x2={x(to)} strokeWidth={3} className="stroke-content-muted" /> : null}
        {from !== undefined && inside(from) ? <rect data-part="from" x={x(from) - MARK / 2} y={-MARK / 2} width={MARK} height={MARK} strokeWidth={2} className={FILLS.from} /> : null}
        {to !== undefined && inside(to) ? <rect data-part="to" x={x(to) - MARK / 2} y={-MARK / 2} width={MARK} height={MARK} strokeWidth={2} className={FILLS.to} /> : null}
      </>
    );
  };

  return (
    <RowChart
      ref={ref}
      data-slot="dumbbell-chart"
      {...props}
      className={styles.root({ className })}
      styles={styles}
      label={label}
      names={drawn.map(({ name }) => name)}
      describe={describe}
      resting={finding}
      named={[most]}
      words={[fromLabel, toLabel]}
      summary={messages.summary({ rows: rows.length, finding })}
      // One number has no length, so it is given some.
      domain={valueDomain ?? (low === high ? [low - 1, high + 1] : [low, high])}
      nice={!valueDomain}
      formatValue={formatValue}
      valueLabel={valueLabel}
      ends={drawn.map(({ by }) => (by === undefined ? undefined : change(write)(by)))}
      draw={draw}
      legend={<MarkKey marks={[{ name: fromLabel, className: FILLS.from }, { name: toLabel, className: FILLS.to }]} />}
    />
  );
}
