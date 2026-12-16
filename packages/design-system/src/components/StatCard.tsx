import type { ElementType } from 'react';
import { accentHoverEdgeClass, accentTextClass } from '../lib/accentClasses';
import { cn } from '../lib/recipe';
import { shapeClass } from '../lib/shape';
import type { AccentToken } from '../lib/theme';

/**
 * Accepted accents. Widened from the four palette names to the full role set;
 * the old names still resolve to the same roles, so existing call sites keep
 * rendering identically.
 */
export type StatCardAccent = AccentToken;

/**
 * `boxed` is the brand's 2px panel, for a figure that stands alone. `quiet` drops the box: a
 * figure in a row of figures, separated from its neighbour by a dashed hairline, so the row reads
 * as one strip rather than as one heavy object per number — see `docs/edge-hierarchy.md`.
 */
export type StatCardAppearance = 'boxed' | 'quiet';

export interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  subtitle?: string;
  icon?: ElementType<{ className?: string }>;
  accent?: StatCardAccent;
  /** `boxed` by default. `quiet` for a card in a row of cards. */
  appearance?: StatCardAppearance;
  className?: string;
}

/**
 * A change is meaning, not decoration, so it reads from the intent roles rather
 * than the card's accent — a card accented `danger` still shows a rise in the
 * success colour.
 */
const CHANGE_CLASS: Record<NonNullable<StatCardProps['changeType']>, string> = {
  positive: 'text-intent-success',
  negative: 'text-intent-danger',
  neutral: 'text-content-muted',
};

export function StatCard({
  title,
  value,
  change,
  changeType = 'positive',
  subtitle,
  icon: Icon,
  accent = 'primary',
  appearance = 'boxed',
  className,
}: StatCardProps) {
  return (
    <div data-slot="stat-card"
      className={cn(
        appearance === 'boxed'
          ? ['bg-surface-raised border-2 border-edge-default strong:border-edge-strong p-6 transition-all duration-200', accentHoverEdgeClass(accent)]
          : 'border-l border-dashed border-edge-subtle px-6 py-4 first:border-l-0 first:pl-0',
        className,
      )}
    >
      <div data-slot="statcard-header" className="flex justify-between items-start mb-2">
        <span data-slot="statcard-label" data-shape="label" className={cn('font-mono text-xs font-bold uppercase tracking-wider text-content-muted', shapeClass('label'))}>
          [ {title} ]
        </span>
        {Icon && <Icon className={cn('h-6 w-6', accentTextClass(accent))} />}
      </div>
      <div data-slot="statcard-value-row" className="flex items-baseline gap-3 my-1">
        <span data-slot="statcard-value" data-shape="figure" className={cn('font-display text-4xl font-extrabold text-content-primary tracking-tight', shapeClass('figure'))}>
          {value}
        </span>
        {change && (
          <span data-slot="statcard-change" data-shape="figure" className={cn('font-mono text-xs font-bold', CHANGE_CLASS[changeType], shapeClass('figure'))}>
            {change}
          </span>
        )}
      </div>
      {subtitle && (
        <p data-slot="statcard-detail" data-shape="phrase" className={cn('font-mono text-xs text-content-muted mt-2', shapeClass('phrase'))}>
          &gt; {subtitle}
        </p>
      )}
    </div>
  );
}
