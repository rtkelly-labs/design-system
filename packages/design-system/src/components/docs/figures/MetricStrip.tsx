import type * as React from 'react';
import { cn } from '../../../lib/recipe';
import { metricStrip as metricStripMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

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
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'metricStrip'>;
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
export function MetricStrip(
  { ref, label, items, className, labels, ...rest }: MetricStripProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(metricStripMessages, labels);
  return (
    <div data-slot="metric-strip" ref={ref} role="group" aria-label={label ?? messages.label} {...rest} className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem]', className)}>
      <dl className="m-0 grid grid-cols-2 @xl:grid-flow-col @xl:auto-cols-fr @xl:grid-cols-none">
        {items.map((m, i) => (
          <div key={`${m.label}-${i}`} className="flex min-w-0 flex-col-reverse gap-1 border-b border-edge-subtle p-3 odd:border-e @xl:border-e last:border-e-0">
            <dt className="type-label text-content-muted">{m.label}</dt>
            <dd className={cn('m-0 type-heading-3 tabular-nums', TONE[m.tone ?? 'neutral'])}><bdi>{m.value}</bdi></dd>
          </div>
        ))}
      </dl>
      <span className="sr-only">{items.length === 0 ? messages.empty : messages.summary({ count: items.length })}</span>
    </div>
  );
}
