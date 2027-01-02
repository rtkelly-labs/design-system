'use client';

import type { HTMLAttributes, RefAttributes } from 'react';
import { ChartEmpty } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { inFull } from '../lib/chartText';
import { formatNumber } from '../lib/format';
import { recipe } from '../lib/recipe';
import { RowChart, type RowPlot } from '../lib/RowChart';
import { funnelChart as funnelChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

const ROW = 34;
const BAR = 24;

const funnelChart = recipe({ extend: chartParts });

export interface FunnelChartStep {
  /** Each step's is its own. */
  label: string;
  /** How many got this far. */
  value: number;
}

export interface FunnelChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What the steps are of, for a screen reader: `From a visit to a paid plan, in May`. */
  label: string;
  /** In the order they are taken, from the top. */
  steps: readonly FunnelChartStep[];
  /** How a number is written. Default: in full. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'funnelChart'>;
}

/**
 * How many are left after each step of one way through, such as signing up, and where the most give up. The light part of
 * a row is who the step before it still had. The bars start from one side and not from the middle, because that is how
 * two lengths can be compared.
 *
 * The chart is one tab stop, and Up, Down, Home and End go through its steps.
 *
 * For names that are not steps use `BarChart`.
 *
 * @example
 * ```tsx
 * <FunnelChart
 *   label="From a visit to a paid plan, in May"
 *   steps={[
 *     { label: 'Visited', value: 18_400 },
 *     { label: 'Signed up', value: 3_120 },
 *     { label: 'Paid', value: 410 },
 *   ]}
 * />
 * ```
 */
export function FunnelChart({ ref, label, steps, formatValue, labels, className, ...props }: FunnelChartProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('funnelChart', funnelChartMessages, labels);
  const locale = useLocale();
  const styles = funnelChart();
  const values = steps.map(({ value }) => (Number.isFinite(value) ? Math.max(0, value) : 0));
  const first = values[0] ?? 0;

  if (first === 0) {
    return <ChartEmpty ref={ref} data-slot="funnel-chart" {...props} dir="ltr" className={styles.root({ className })} styles={styles}>{messages.empty}</ChartEmpty>;
  }

  const write = inFull(locale, formatValue);
  // Two in a thousand is not none of them.
  const share = (part: number, of: number) => formatNumber(of > 0 ? part / of : 0, locale, { style: 'percent', maximumSignificantDigits: part / of < 0.1 ? 2 : 3 });
  const lost = values.map((value, i) => (i === 0 || values[i - 1] === 0 ? 0 : 1 - value / values[i - 1]!));
  const most = lost.reduce((best, each, i) => (each > lost[best]! ? i : best), 0);
  const finding = lost[most]! > 0 ? messages.most({ from: steps[most - 1]!.label, to: steps[most]!.label, share: share(values[most - 1]! - values[most]!, values[most - 1]!) }) : messages.still;

  const draw = (at: number, { x }: RowPlot) => (
    <>
      {at > 0 && values[at - 1]! > values[at]! ? <rect data-part="lost" x={x(values[at]!)} y={-BAR / 2} width={x(values[at - 1]!) - x(values[at]!)} height={BAR} className="fill-accent-primary/10" /> : null}
      <rect data-part="left" y={-BAR / 2} width={Math.max(1, x(values[at]!))} height={BAR} className="fill-accent-primary" />
    </>
  );

  return (
    <RowChart
      ref={ref}
      data-slot="funnel-chart"
      {...props}
      className={styles.root({ className })}
      styles={styles}
      label={label}
      names={steps.map((step) => step.label)}
      describe={(at) => {
        const [name, value] = [steps[at]!.label, write(values[at]!)];
        if (at === 0) return messages.first({ name, value });
        return at === 1 ? messages.second({ name, value, ofFirst: share(values[at]!, first) }) : messages.step({ name, value, ofLast: share(values[at]!, values[at - 1]!), ofFirst: share(values[at]!, first) });
      }}
      resting={finding}
      named={most > 0 ? [most - 1, most] : []}
      summary={messages.summary({ steps: steps.length, finding })}
      domain={[0, values.reduce((a, b) => Math.max(a, b))]}
      axis={false}
      ends={values.map((value, i) => (i === 0 ? write(value) : messages.end({ value: write(value), ofFirst: share(value, first) })))}
      height={ROW}
      draw={draw}
    />
  );
}
