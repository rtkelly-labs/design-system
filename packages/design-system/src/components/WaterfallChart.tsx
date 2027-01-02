'use client';

import type { HTMLAttributes, RefAttributes } from 'react';
import { ChartEmpty } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { change, inFull } from '../lib/chartText';
import { MarkKey } from '../lib/MarkKey';
import { recipe } from '../lib/recipe';
import { RowChart, type RowPlot } from '../lib/RowChart';
import { waterfallChart as waterfallChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

const ROW = 30;
const BAR = 20;

/** More is solid and less is light with an edge, so they differ without their colour, as well as by the sign of their number. */
const FILLS = {
  more: 'fill-accent-primary stroke-accent-primary',
  less: 'fill-accent-primary/10 stroke-accent-primary',
  total: 'fill-content-secondary stroke-content-secondary',
} as const;

const waterfallChart = recipe({ extend: chartParts });

export interface WaterfallChartStep {
  /** Each step's is its own. */
  label: string;
  /** What it adds to the total, or takes from it when it is less than zero. */
  change?: number;
  /** Draws what it has all come to, from zero. For the first step, the last one, and any between that is worth a stop. */
  total?: boolean;
}

export interface WaterfallChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What the total is of, for a screen reader: `Monthly revenue, from January to February`. */
  label: string;
  /** In order, from the top. The totals are added up from them. */
  steps: readonly WaterfallChartStep[];
  /** What the axis measures, written at its end. */
  valueLabel?: string;
  /** How a number is written. Default: as `12.8k` on the axis, and in full where it is read out. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'waterfallChart'>;
}

/**
 * Why a total changed: each step starts where the one before it ended. It is for what came in and went out between two totals,
 * such as revenue from one month to the next, or a bill from one release to the next.
 *
 * It goes down the page and not across it, so that the steps can have names as long as they need. Every total is added up
 * from the steps, so what is drawn always agrees with them.
 *
 * The chart is one tab stop, and Up, Down, Home and End go through its steps.
 *
 * For numbers that do not add up to each other use `BarChart`. For what is left after each step of one way through use
 * `FunnelChart`.
 *
 * @example
 * ```tsx
 * <WaterfallChart
 *   label="Monthly revenue, from January to February"
 *   steps={[
 *     { label: 'January', change: 42_000, total: true },
 *     { label: 'New customers', change: 6_400 },
 *     { label: 'Cancelled', change: -3_900 },
 *     { label: 'February', total: true },
 *   ]}
 * />
 * ```
 */
export function WaterfallChart({ ref, label, steps, valueLabel, formatValue, labels, className, ...props }: WaterfallChartProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('waterfallChart', waterfallChartMessages, labels);
  const locale = useLocale();
  const styles = waterfallChart();

  const drawn = steps.reduce<{ name: string; by: number; from: number; to: number; most: number; kind: keyof typeof FILLS }[]>((before, step) => {
    const by = Number.isFinite(step.change) ? step.change! : 0;
    const start = before.at(-1)?.to ?? 0;
    const sum = start + by;
    // 0.1 and 0.2 less 0.3 is nothing, and not 0.00000000000000006.
    // The largest since it was last at zero, which is how much a computer may be out by.
    const most = Math.max(start === 0 ? 0 : before.at(-1)!.most, Math.abs(by), Math.abs(sum));
    const to = !Number.isInteger(sum) && Math.abs(sum) <= Number.EPSILON * steps.length * most ? 0 : sum;
    return [...before, { name: step.label, by, from: step.total ? 0 : start, to, most, kind: step.total ? 'total' : by < 0 ? 'less' : 'more' }];
  }, []);

  if (drawn.length === 0) {
    return <ChartEmpty ref={ref} data-slot="waterfall-chart" {...props} className={styles.root({ className })} styles={styles}>{messages.empty}</ChartEmpty>;
  }

  const write = inFull(locale, formatValue);
  const places = drawn.flatMap(({ from, to }) => [from, to]);
  const [low, high] = [places.reduce((a, b) => Math.min(a, b), 0), places.reduce((a, b) => Math.max(a, b), 0)];
  const largest = drawn.filter(({ kind }) => kind !== 'total').reduce<(typeof drawn)[number] | undefined>((best, step) => (Math.abs(step.by) > Math.abs(best?.by ?? 0) ? step : best), undefined);
  const finding = largest ? messages.most(largest.name, change(write)(largest.by)) : messages.still;

  const draw = (at: number, { x }: RowPlot) => {
    const { from, to, kind } = drawn[at]!;
    const [start, end] = [Math.min(x(from), x(to)), Math.max(x(from), x(to))];
    return (
      <>
        {/* A change of nothing is still seen, as a line. */}
        <rect data-part={kind} x={start} y={-BAR / 2} width={Math.max(1, end - start)} height={BAR} strokeWidth={1.5} className={FILLS[kind]} />
        {at + 1 < drawn.length ? <line x1={x(to)} x2={x(to)} y1={BAR / 2} y2={ROW - BAR / 2} className="stroke-content-muted" /> : null}
      </>
    );
  };

  return (
    <RowChart
      ref={ref}
      data-slot="waterfall-chart"
      {...props}
      className={styles.root({ className })}
      styles={styles}
      label={label}
      names={drawn.map(({ name }) => name)}
      describe={(at) => {
        const { name, by, to, kind } = drawn[at]!;
        return kind === 'total' ? messages.total(name, write(to)) : messages.step(name, change(write)(by), write(to));
      }}
      resting={finding}
      summary={messages.summary(steps.length, finding)}
      domain={low === high ? [0, 1] : [low, high]}
      formatValue={formatValue}
      valueLabel={valueLabel}
      ends={drawn.map(({ by, to, kind }) => (kind === 'total' ? write(to) : change(write)(by)))}
      height={ROW}
      draw={draw}
      legend={<MarkKey marks={([['more', messages.more], ['less', messages.less], ['total', messages.totals]] as const).filter(([kind]) => drawn.some((step) => step.kind === kind)).map(([kind, name]) => ({ name, className: FILLS[kind] }))} />}
    />
  );
}
