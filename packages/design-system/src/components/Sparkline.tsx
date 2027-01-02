'use client';

import { AreaClosed, LinePath } from '@visx/shape';
import { scaleLinear } from '@visx/scale';
import type { SVGProps, RefAttributes } from 'react';
import { cn } from '../lib/recipe';
import { type AccentToken, accentVar } from '../lib/theme';
import { sparkline as sparklineMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useMessages } from './LocaleProvider';

export interface SparklineProps extends Omit<SVGProps<SVGSVGElement>, 'data'> {
  /** Ordered series of numerical values to plot across the trend line. */
  data: number[];
  /**
   * The value the series is judged against, drawn as a dashed line across the full width. The scale
   * stretches to include it, so it is never off the chart.
   */
  baseline?: number;
  /** Mark the last point. Default `false`. */
  marker?: boolean;
  /** Display width in pixels or coordinate units (default 120). */
  width?: number;
  /** Display height in pixels or coordinate units (default 32). */
  height?: number;
  /** Role accent controlling line stroke and area wash (default 'primary'). */
  accent?: AccentToken;
  /** Whether to render a semi-transparent area fill beneath the trend line (default true). */
  showArea?: boolean;
  /**
   * What a screen reader says for the chart. Without it, the first and last values, and the baseline
   * if there is one.
   */
  ariaLabel?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'sparkline'>;
}

/**
 * Compact brutalist metric trend indicator.
 *
 * Renders an inline, unopinionated linear SVG trend line with an optional area wash.
 * Engineered for data density inside StatCards, table cells, and summary badges
 * without axis decoration or DOM layout overhead.
 *
 * `baseline` and `marker` compare the newest value with the one it is judged against. The chart
 * draws no text, so say the difference beside it, with `DeltaValue`:
 *
 * ```tsx
 * <Sparkline data={[212, 215, 209, 231]} baseline={210} marker ariaLabel="Bundle size, last 4 builds" />
 * <DeltaValue before={210} after={231} unit="kB" direction="lower-is-better" />
 * ```
 */
export function Sparkline(
  {
    ref,
    data,
    baseline,
    marker = false,
    width = 120,
    height = 32,
    accent = 'primary',
    showArea = true,
    ariaLabel,
    labels,
    className,
    ...props
  }: SparklineProps & RefAttributes<SVGSVGElement>,
) {
  const messages = useMessages('sparkline', sparklineMessages, labels);
  const strokeColor = accentVar(accent);

  if (!data || data.length === 0) {
    return (
      <svg
        ref={ref}
        data-slot="sparkline"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel ?? messages.empty}
        className={cn('inline-block overflow-visible', className)}
        {...props}
        direction="ltr"
      >
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="var(--ds-border-subtle)"
          strokeWidth={1}
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  const judged = baseline === undefined ? data : [...data, baseline];
  const minVal = Math.min(...judged);
  const maxVal = Math.max(...judged);
  // Room for half the marker, so it stays inside the box.
  const padding = marker ? 4 : 2;

  const xScale = scaleLinear<number>({
    domain: [0, Math.max(1, data.length - 1)],
    range: [padding, width - padding],
  });

  const yScale = scaleLinear<number>({
    domain: minVal === maxVal ? [minVal - 1, maxVal + 1] : [minVal, maxVal],
    range: [height - padding, padding],
  });

  const first = data[0]!;
  const last = data[data.length - 1]!;
  // A series of one has no line, so its marker replaces the dot and sits where the newest value always is.
  const markerX = data.length === 1 ? width - padding : xScale(data.length - 1);
  const markerY = yScale(last);

  return (
    <svg
      ref={ref}
      data-slot="sparkline"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel ?? messages.trend({ first, last, baseline })}
      className={cn('inline-block overflow-visible', className)}
      {...props}
      direction="ltr"
    >
      {showArea && data.length > 1 && (
        <AreaClosed
          data={data}
          x={(_, i) => xScale(i) ?? 0}
          y={(d) => yScale(d) ?? 0}
          yScale={yScale}
          fill={strokeColor}
          fillOpacity={0.12}
        />
      )}

      {baseline !== undefined && (
        <line
          data-part="baseline"
          x1={0}
          y1={yScale(baseline)}
          x2={width}
          y2={yScale(baseline)}
          stroke="var(--ds-text-muted)"
          strokeWidth={1}
          strokeDasharray="4 3"
          shapeRendering="crispEdges"
        />
      )}

      {!(marker && data.length === 1) && (
        <LinePath
          data={data}
          x={(_, i) => xScale(i) ?? 0}
          y={(d) => yScale(d) ?? 0}
          stroke={strokeColor}
          strokeWidth={2}
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      )}

      {marker && (
        <rect
          data-part="marker"
          x={markerX - 3.5}
          y={markerY - 3.5}
          width={7}
          height={7}
          fill="var(--ds-text-primary)"
          stroke="var(--ds-surface-base)"
          strokeWidth={1}
        />
      )}
    </svg>
  );
}
