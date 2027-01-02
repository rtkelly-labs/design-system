import type * as React from 'react';
import { formatNumber } from '../../lib/format';
import { cn } from '../../lib/recipe';
import { deltaValue as deltaValueMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';

/** Which way a measurement is preferred to move. Omit when neither is. */
export type MetricDirection = 'higher-is-better' | 'lower-is-better';

export interface DeltaValueProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The baseline's value. `null` or omitted when the measurement is new. */
  before?: number | null;
  /** The candidate's value. `null` or omitted when the measurement is gone. */
  after?: number | null;
  /** Printed after each value, e.g. `kB` or `ms`. */
  unit?: string;
  /**
   * The measurement's declared direction. A move with it is drawn in the success role, a move
   * against it in danger with ▲ or ▼ in bold. Without one, change stays uncoloured.
   */
  direction?: MetricDirection;
  /** Relative-change bands. A move under `noise` stays uncoloured; at or over `major` it is bold, with or without a direction. */
  significance?: DeltaSignificance;
  /** Also print the relative change. A zero baseline prints `n/a` rather than infinity. */
  relative?: boolean;
  /** Formats each number. Left out, it is grouped for `locale`. */
  format?: (value: number) => string;
  /** The locale numbers are written for. English when left out, so a server and a browser write the same. */
  locale?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'deltaValue'>;
  /** Additional classes for the value. */
  className?: string;
}

const TWO_PLACES = { maximumFractionDigits: 2 };
const PERCENT = { style: 'percent', maximumFractionDigits: 1 } as const;

function signed(value: number, format: (value: number) => string): string {
  if (value > 0) return `+${format(value)}`;
  if (value < 0) return `−${format(-value)}`;
  return format(0);
}

/** `against` when the change moves away from the preferred direction, `with` when toward it. */
export function deltaTrend(change: number, direction?: MetricDirection): 'against' | 'with' | undefined {
  if (direction == null || change === 0) return undefined;
  const up = change > 0;
  return (direction === 'lower-is-better') === up ? 'against' : 'with';
}

/** Relative-change bands, as fractions of the baseline: under `noise` is drawn quiet, at or over `major` heavy. */
export interface DeltaSignificance {
  noise?: number;
  major?: number;
}

export const DEFAULT_SIGNIFICANCE: Required<DeltaSignificance> = { noise: 0.02, major: 0.1 };

/** How loudly a relative change should read. `undefined` relative (no baseline to divide by) is `notable`. */
export function deltaSignificance(relative: number | undefined, bands: DeltaSignificance = {}): 'noise' | 'notable' | 'major' {
  if (relative == null || !Number.isFinite(relative)) return 'notable';
  const { noise, major } = { ...DEFAULT_SIGNIFICANCE, ...bands };
  const size = Math.abs(relative);
  if (size < noise) return 'noise';
  return size >= major ? 'major' : 'notable';
}

/** Text colour for a directed change: better is success, worse is danger, noise and undirected change stay neutral. */
export function trendTone(trend: 'against' | 'with' | undefined, significance: 'noise' | 'notable' | 'major'): string {
  if (trend == null || significance === 'noise') return 'text-content-secondary';
  return trend === 'against' ? 'text-intent-danger' : 'text-intent-success';
}

/**
 * A measured change, `before → after +n`, the form a numeric Delta reports.
 *
 * Colour follows the declared direction and the size of the move: toward the preferred direction
 * reads as success, away from it as danger, and a relative move under the noise band stays
 * neutral. With no direction declared a change is only a change and is never coloured. Whether a
 * move is acceptable is still the Assessment's call; this only says which way it went and how far. A new or missing measurement says so
 * in words, and a zero baseline makes the relative change `n/a` rather than an infinite percent.
 */
export function DeltaValue(
  { ref, before, after, unit, direction, significance, relative = false, format = (value: number) => formatNumber(value, locale, TWO_PLACES), className, labels, locale, ...rest }: DeltaValueProps & React.RefAttributes<HTMLSpanElement>,
) {
  const messages = withLabels(deltaValueMessages, labels);
  const withUnit = (value: number) => (unit ? `${format(value)} ${unit}` : format(value));
  const base = 'inline-flex items-baseline gap-1.5 whitespace-nowrap type-data';

  // NaN or an infinity is not a measurement: say so rather than report a zero or infinite move.
  const invalid = (v: number | null | undefined) => v != null && !Number.isFinite(v);
  if ((before == null && after == null) || invalid(before) || invalid(after)) {
    return (
      <span ref={ref} data-slot="delta-value" data-state="unmeasured" {...rest} className={cn(base, 'text-content-muted', className)}>
        <span aria-hidden="true">—</span>
        <span className="sr-only"><bdi>{messages.notMeasured}</bdi></span>
      </span>
    );
  }
  if (before == null) {
    return (
      <span ref={ref} data-slot="delta-value" data-state="new" {...rest} className={cn(base, 'text-content-primary', className)}>
        <span className="type-status text-content-muted">{messages.new}</span>
        <span dir="auto">{withUnit(after!)}</span>
      </span>
    );
  }
  if (after == null) {
    return (
      <span ref={ref} data-slot="delta-value" data-state="missing" {...rest} className={cn(base, 'text-content-secondary', className)}>
        <span dir="auto" className="line-through">{withUnit(before)}</span>
        <span className="type-status text-content-muted">{messages.gone}</span>
      </span>
    );
  }

  const change = after - before;
  if (change === 0) {
    return (
      <span ref={ref} data-slot="delta-value" data-state="unchanged" {...rest} className={cn(base, 'text-content-muted', className)}>
        <span dir="auto">{withUnit(after)}</span>
        <span aria-hidden="true">=</span>
        <span className="sr-only"><bdi>{messages.unchanged}</bdi></span>
      </span>
    );
  }

  const trend = deltaTrend(change, direction);
  const size = deltaSignificance(before === 0 ? undefined : change / Math.abs(before), significance);
  const rel = relative ? (before === 0 ? messages.notApplicable : signed(change / Math.abs(before), (ratio) => formatNumber(ratio, locale, PERCENT))) : null;
  return (
    <span ref={ref} data-slot="delta-value" data-state="changed" data-trend={trend} data-significance={size} {...rest} className={cn(base, 'text-content-primary', className)}>
      <span dir="auto" className="text-content-secondary">{withUnit(before)}</span>
      <span aria-hidden="true" className="text-content-muted rtl:-scale-x-100">→</span>
      <span className="sr-only"><bdi>{messages.to}</bdi></span>
      <span dir="auto">{withUnit(after)}</span>
      <span dir="auto" data-slot="delta-value-change" className={cn(trendTone(trend, size), (size === 'major' || (trend === 'against' && size !== 'noise')) && 'type-strong')}>
        {signed(change, format)}
        {rel != null ? <bdi className="ps-1 text-content-muted">({rel})</bdi> : null}
      </span>
      {/* A move has a trend only when a direction was given. */}
      {trend ? (
        <>
          <span aria-hidden="true" className={cn('type-note', trendTone(trend, size))}>{change > 0 ? '▲' : '▼'}</span>
          <span className="sr-only"><bdi>{messages.trend({ trend, direction: direction! })}</bdi></span>
        </>
      ) : null}
    </span>
  );
}
