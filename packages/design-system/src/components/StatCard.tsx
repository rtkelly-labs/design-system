import { forwardRef } from 'react';
import type { ElementType, HTMLAttributes } from 'react';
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
 * `boxed` is the framed panel, for a figure that stands alone. `quiet` drops the box: a
 * figure in a row of figures, separated from its neighbour by a dashed hairline, so the row reads
 * as one strip rather than as one heavy object per number — see `docs/edge-hierarchy.md`.
 */
export type StatCardAppearance = 'boxed' | 'quiet';

export interface StatCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children'> {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  subtitle?: string;
  icon?: ElementType<{ className?: string }>;
  accent?: StatCardAccent;
  /** `boxed` by default. `quiet` for a card in a row of cards. */
  appearance?: StatCardAppearance;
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

/** One figure with its label, and optionally its change. `className`, `ref` and `div` attributes go to its root. */
export const StatCard = forwardRef<HTMLDivElement, StatCardProps>(function StatCard({
  title,
  value,
  change,
  changeType = 'positive',
  subtitle,
  icon: Icon,
  accent = 'primary',
  appearance = 'boxed',
  className,
  ...props
}, ref) {
  return (
    <div
      ref={ref}
      {...props}
      data-slot="stat-card"
      className={cn(
        // The card sizes its type by its own width, not the page's: four across a 1280px page leaves ~160px.
        '@container',
        appearance === 'boxed'
          ? ['bg-surface-raised border strong:border-2 border-edge-default strong:border-edge-strong p-6 transition-all duration-200', accentHoverEdgeClass(accent)]
          : 'border-l border-dashed border-edge-subtle px-6 py-4 first:border-l-0 first:pl-0',
        className,
      )}
    >
      <div data-slot="statcard-header" className="flex justify-between items-start mb-2">
        <span data-slot="statcard-label" data-shape="label" className={cn('font-sans tabular-nums text-xs font-bold text-balance text-content-muted', shapeClass('label'))}>
          {title}
        </span>
        {Icon && <Icon className={cn('h-6 w-6', accentTextClass(accent))} />}
      </div>
      {/* The figure steps down to 3xl in a narrow card so a short one fits on its line; a value wider
          than the card (`Synced 10m ago` in a third of a tablet) wraps between words, balanced, rather
          than overflowing it. */}
      <div data-slot="statcard-value-row" className="flex flex-wrap items-baseline gap-x-3 gap-y-1 my-1">
        <span data-slot="statcard-value" data-shape="figure" className={cn('font-display text-3xl @[14rem]:text-4xl text-balance font-extrabold text-content-primary tracking-tight', shapeClass('figure'))}>
          {value}
        </span>
        {change && (
          <span data-slot="statcard-change" data-shape="figure" className={cn('font-sans tabular-nums text-xs font-bold whitespace-nowrap', CHANGE_CLASS[changeType], shapeClass('figure'))}>
            {change}
          </span>
        )}
      </div>
      {subtitle && (
        <p data-slot="statcard-detail" data-shape="phrase" className={cn('font-sans tabular-nums text-xs text-content-muted mt-2', shapeClass('phrase'))}>
          {subtitle}
        </p>
      )}
    </div>
  );
});
