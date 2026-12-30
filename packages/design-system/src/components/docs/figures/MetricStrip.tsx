import * as React from 'react';
import { cn } from '../../../lib/recipe';

export type MetricTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface Metric {
  /** The figure itself, already formatted, e.g. `5.5:1` or `+8.4%`. */
  value: string;
  /** What the figure counts, in a few words. */
  label: string;
  /** Colours the value by meaning. Defaults to `neutral`. */
  tone?: MetricTone;
}

export interface MetricStripProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name for the strip. */
  label?: string;
  /** Two to five metrics, left to right. */
  items: readonly Metric[];
  /** Additional classes for the strip. */
  className?: string;
}

const TONE: Record<MetricTone, string> = {
  neutral: 'text-content-primary',
  success: 'text-intent-success',
  warning: 'text-intent-warning',
  danger: 'text-intent-danger',
};

/** A row of headline figures, each with a short label, read before the detail. */
export const MetricStrip = React.forwardRef<HTMLDivElement, MetricStripProps>(function MetricStrip(
  { label = 'Metrics', items, className, ...rest },
  ref,
) {
  return (
    <div data-slot="metric-strip" ref={ref} role="group" aria-label={label} {...rest} className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem]', className)}>
      <dl className="m-0 grid grid-cols-2 @xl:grid-flow-col @xl:auto-cols-fr @xl:grid-cols-none">
        {items.map((m, i) => (
          <div key={`${m.label}-${i}`} className="flex min-w-0 flex-col-reverse gap-1 border-b border-edge-subtle p-3 odd:border-r @xl:border-r last:border-r-0">
            <dt className="font-sans text-xs font-bold text-content-muted">{m.label}</dt>
            <dd className={cn('m-0 font-display text-xl font-extrabold tabular-nums', TONE[m.tone ?? 'neutral'])}>{m.value}</dd>
          </div>
        ))}
      </dl>
      <span className="sr-only">{items.length === 0 ? 'No metrics.' : `${items.length} metric${items.length === 1 ? '' : 's'}.`}</span>
    </div>
  );
});
