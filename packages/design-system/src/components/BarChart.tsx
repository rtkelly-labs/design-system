'use client';

import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { ParentSize } from '@visx/responsive';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Bar } from '@visx/shape';
import {
  type ForwardedRef,
  forwardRef,
  type KeyboardEvent,
  type SVGProps,
  useId,
  useRef,
  useState,
} from 'react';
import { cn } from '../lib/recipe';
import { barChart as barChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useMessages } from './LocaleProvider';
import { type AccentToken, accentVar } from '../lib/theme';


export interface BarChartDatum {
  label: string;
  value: number;
  accent?: AccentToken;
}

export interface BarChartProps extends Omit<SVGProps<SVGSVGElement>, 'data'> {
  /** Categorical data points with labels and numeric values. A negative value's bar runs the other way from zero. */
  data: BarChartDatum[];
  /** SVG coordinate width (default 500). */
  width?: number;
  /** SVG coordinate height (default 260). */
  height?: number;
  /** Whether chart width dynamically tracks parent container width (default false). */
  responsive?: boolean;
  /** Bar layout orientation (default 'vertical'). */
  orientation?: 'vertical' | 'horizontal';
  /** Default accent token applied to bars without their own accent (default 'primary'). */
  accent?: AccentToken;
  /** Whether to render background coordinate grid lines (default true). */
  showGrid?: boolean;
  /** Whether to render numeric value labels beside or above bars (default true). */
  showValues?: boolean;
  /**
   * What the value axis runs between, as given. Without it the axis fits the data, so it changes when the data does;
   * set it when the bars move, or when two charts are compared. Zero is always on it, because bars leave from there.
   * Room is kept for the longest label, so give moving bars a `formatValue` that prints no value longer than the ends.
   */
  valueDomain?: readonly [min: number, max: number];
  /** How a value is printed on its bar and read out (default as it is, with a true minus). */
  formatValue?: (value: number) => string;
  /** Custom fallback message when dataset is empty. Default: the `empty` message, `No data`. */
  emptyMessage?: string;
  /** What the chart is of, for a screen reader. The bars and their values are read after it, so leave them out. */
  ariaLabel?: string;
  /** Inset padding between outer canvas and plotting coordinates. */
  margin?: { top: number; right: number; bottom: number; left: number };
  /**
   * Makes the bars interactive. Each bar becomes a button named "LABEL: VALUE":
   * the chart is one tab stop, ←/→ (or ↑/↓, Home, End) move between bars and
   * Enter or Space calls this. Without it the bars are a picture, with no
   * pointer cursor or hover change.
   */
  onBarClick?: (datum: BarChartDatum, index: number) => void;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'barChart'>;
}

/** What the axis leaves for a label when it places one, in px. The label's own size is its role's. */
const TICK_ROOM = 13;
const DEFAULT_VERTICAL_MARGIN = { top: 28, right: 24, bottom: 44, left: 48 };
const DEFAULT_HORIZONTAL_MARGIN = { top: 20, right: 52, bottom: 36, left: 92 };

/** The focus ring an interactive bar draws, matching LatencyHeatmap's chart. */
const INTERACTIVE_BAR =
  'cursor-pointer hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary';

/** Between a bar's end and the value printed beyond it. */
const LABEL_GAP = 6;
/** What a printed value takes up: the height of its line, and the width of one 13px bold digit. */
const LABEL_HEIGHT = 14;
const LABEL_DIGIT = 8;

/** A leading hyphen as a true minus, which is how the axis prints it. */
const withMinus = (text: string) => text.replace(/^-/, '−');

/** The value axis's ends, and what the printed values need of the plot. `plot` is its length along that axis. */
function valueRange({ data, valueDomain, printed, showValues, isHorizontal, plot }: {
  data: readonly BarChartDatum[];
  valueDomain: BarChartProps['valueDomain'];
  printed: (value: number) => string;
  showValues: boolean;
  isHorizontal: boolean;
  plot: number;
}) {
  const values = data.map((d) => d.value);
  const low = Math.min(0, ...(valueDomain ?? values));
  const signed = low < 0;
  // Without negatives the scale never tops out below 1, so a row of zeros still has an axis.
  const high = valueDomain ? Math.max(0, ...valueDomain) : Math.max(signed ? 0 : 1, ...values);
  // Room past the last tick for the values printed under, or left of, the negative bars. A plot
  // that would lose more than half of itself to it prints them across the zero line instead,
  // where a negative bar leaves its row empty.
  const labelSize = isHorizontal
    ? LABEL_DIGIT * Math.max(0, ...[...values, ...(valueDomain ?? [])].filter((v) => v < 0).map((v) => printed(v).length))
    : LABEL_HEIGHT;
  const labelsBeyond = LABEL_GAP + labelSize <= plot / 2;
  const domain: [number, number] = [low, high];
  return { domain, signed, labelsBeyond, labelRoom: signed && showValues && labelsBeyond ? LABEL_GAP + labelSize : 0 };
}

function ZeroLine({ at, length, vertical }: { at: number; length: number; vertical: boolean }) {
  const ends = vertical ? { x1: at, x2: at, y1: 0, y2: length } : { x1: 0, x2: length, y1: at, y2: at };
  return <line {...ends} stroke="var(--ds-border-strong)" strokeWidth={2} />;
}

interface InternalCanvasProps extends Omit<BarChartProps, 'responsive'> {
  svgRef?: ForwardedRef<SVGSVGElement>;
}

function BarChartCanvas({
  data,
  width: outerWidth = 500,
  height: outerHeight = 260,
  orientation = 'vertical',
  accent = 'primary',
  showGrid = true,
  showValues = true,
  valueDomain,
  formatValue = String,
  emptyMessage,
  ariaLabel,
  margin: customMargin,
  onBarClick,
  labels,
  className,
  svgRef,
  ...props
}: InternalCanvasProps) {
  const zoom = useChartZoom();
  const width = outerWidth / zoom;
  const height = outerHeight / zoom;
  const messages = useMessages('barChart', barChartMessages, labels);
  // Roving tabindex: one bar is the tab stop, the arrows move it.
  const [active, setActive] = useState(0);
  const bars = useRef<(SVGRectElement | null)[]>([]);
  const interactive = onBarClick !== undefined;
  const valuesId = useId();

  const isHorizontal = orientation === 'horizontal';
  const margin =
    customMargin ?? (isHorizontal ? DEFAULT_HORIZONTAL_MARGIN : DEFAULT_VERTICAL_MARGIN);

  const xMax = Math.max(0, width - margin.left - margin.right);
  const yMax = Math.max(0, height - margin.top - margin.bottom);

  if (!data || data.length === 0) {
    return (
      <svg
        ref={svgRef}
        data-slot="barchart"
        {...chartFrame(zoom, width, height)}
        role="img"
        aria-label={ariaLabel ?? messages.emptyLabel}
        className={cn(
          'w-full max-w-full overflow-visible border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base',
          CHART_TEXT,
          className,
        )}
        {...props}
      >
        <text
          x={width / 2}
          y={height / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--ds-text-muted)"
          className="type-label tabular-nums"
        >
          {emptyMessage ?? messages.empty}
        </text>
      </svg>
    );
  }

  const said = (d: BarChartDatum) => `${d.label}: ${formatValue(d.value)}`;
  const printed = (value: number) => withMinus(formatValue(value));
  const { domain, signed, labelsBeyond, labelRoom } = valueRange({ data, valueDomain, printed, showValues, isHorizontal, plot: isHorizontal ? xMax : yMax });

  const categoryScale = scaleBand<string>({
    domain: data.map((d) => d.label),
    range: isHorizontal ? [0, yMax] : [0, xMax],
    padding: 0.3,
  });

  const stop = Math.min(active, data.length - 1);
  const moveTo = (index: number) => {
    setActive(index);
    bars.current[index]?.focus();
  };
  const onBarKeyDown = (event: KeyboardEvent<SVGRectElement>, index: number) => {
    const last = data.length - 1;
    let next: number | null = null;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = Math.min(last, index + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = Math.max(0, index - 1);
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        onBarClick?.(data[index], index);
        return;
      default:
        return;
    }
    event.preventDefault();
    moveTo(next);
  };
  const barProps = (d: BarChartDatum, index: number) =>
    interactive
      ? {
          innerRef: (el: SVGRectElement | null) => {
            bars.current[index] = el;
          },
          role: 'button',
          tabIndex: index === stop ? 0 : -1,
          'aria-label': said(d),
          className: INTERACTIVE_BAR,
          onClick: () => {
            setActive(index);
            onBarClick(d, index);
          },
          onKeyDown: (event: KeyboardEvent<SVGRectElement>) => onBarKeyDown(event, index),
        }
      : {};

  const valueScale = scaleLinear<number>({
    domain,
    range: isHorizontal ? [labelRoom, xMax] : [yMax - labelRoom, 0],
    nice: !valueDomain,
  });
  const zero = valueScale(0);

  return (
    <svg
      ref={svgRef}
      data-slot="barchart"
      {...chartFrame(zoom, width, height)}
      // A picture until the bars take input; then a group of buttons, since an
      // `img` hides its children from assistive technology. That hides the
      // printed values too, so a picture is described by them.
      role={interactive ? 'group' : 'img'}
      aria-label={ariaLabel ?? messages.label(data.length)}
      aria-describedby={interactive ? undefined : valuesId}
      className={cn(
        'w-full max-w-full overflow-visible border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base',
        CHART_TEXT,
        className,
      )}
      {...props}
    >
      {!interactive && <desc id={valuesId}>{data.map(said).join(', ')}</desc>}
      <Group left={margin.left} top={margin.top}>
        {showGrid &&
          (isHorizontal ? (
            <GridColumns
              scale={valueScale}
              height={yMax}
              stroke="var(--ds-border-subtle)"
              strokeWidth={1}
            />
          ) : (
            <GridRows
              scale={valueScale}
              width={xMax}
              stroke="var(--ds-border-subtle)"
              strokeWidth={1}
            />
          ))}

        {data.map((d, index) => {
          const barAccent = d.accent ?? accent;
          const fillColor = accentVar(barAccent);
          const below = d.value < 0 && labelsBeyond;

          if (isHorizontal) {
            const barY = categoryScale(d.label) ?? 0;
            const barHeight = categoryScale.bandwidth();
            const end = valueScale(d.value);
            const barX = Math.min(zero, end);
            const barWidth = Math.abs(end - zero);

            return (
              <Group key={`bar-h-${d.label}-${index}`}>
                <Bar
                  x={barX}
                  y={barY}
                  width={barWidth}
                  height={barHeight}
                  fill={fillColor}
                  stroke="var(--ds-border-strong)"
                  strokeWidth={2}
                  {...barProps(d, index)}
                />
                {showValues && (
                  <text
                    x={below ? end - LABEL_GAP : Math.max(zero, end) + LABEL_GAP}
                    y={barY + barHeight / 2}
                    textAnchor={below ? 'end' : undefined}
                    dominantBaseline="central"
                    fill="var(--ds-text-primary)"
                    className="type-label tabular-nums"
                  >
                    {printed(d.value)}
                  </text>
                )}
              </Group>
            );
          }

          const barX = categoryScale(d.label) ?? 0;
          const barWidth = categoryScale.bandwidth();
          const end = valueScale(d.value);
          const barHeight = Math.abs(end - zero);
          const barY = Math.min(zero, end);

          return (
            <Group key={`bar-v-${d.label}-${index}`}>
              <Bar
                x={barX}
                y={barY}
                width={barWidth}
                height={barHeight}
                fill={fillColor}
                stroke="var(--ds-border-strong)"
                strokeWidth={2}
                {...barProps(d, index)}
              />
              {showValues && (
                <text
                  x={barX + barWidth / 2}
                  y={below ? end + LABEL_GAP : Math.min(zero, end) - LABEL_GAP}
                  textAnchor="middle"
                  dominantBaseline={below ? 'hanging' : undefined}
                  fill="var(--ds-text-primary)"
                  className="type-label tabular-nums"
                >
                  {printed(d.value)}
                </text>
              )}
            </Group>
          );
        })}

        {/* Zero is no longer an edge of the plot, so it is drawn as the line the bars leave from. */}
        {signed && <ZeroLine at={zero} length={isHorizontal ? yMax : xMax} vertical={isHorizontal} />}

        {isHorizontal ? (
          <>
            <AxisLeft
              scale={categoryScale}
              hideAxisLine={signed}
              hideTicks={signed}
              stroke="var(--ds-border-strong)"
              strokeWidth={2}
              tickStroke="var(--ds-border-strong)"
              tickLength={4}
              tickLabelProps={{
                fill: 'var(--ds-text-secondary)',
                className: 'type-note tabular-nums',
                fontSize: TICK_ROOM,
                textAnchor: 'end',
                dominantBaseline: 'central',
                dx: '-0.25em',
              }}
            />
            <AxisBottom
              top={yMax}
              scale={valueScale}
              stroke="var(--ds-border-strong)"
              strokeWidth={2}
              tickStroke="var(--ds-border-strong)"
              tickLength={4}
              tickLabelProps={{
                fill: 'var(--ds-text-secondary)',
                className: 'type-note tabular-nums',
                fontSize: TICK_ROOM,
                textAnchor: 'middle',
                dominantBaseline: 'hanging',
                dy: '0.25em',
              }}
            />
          </>
        ) : (
          <>
            <AxisBottom
              top={yMax}
              scale={categoryScale}
              hideAxisLine={signed}
              hideTicks={signed}
              stroke="var(--ds-border-strong)"
              strokeWidth={2}
              tickStroke="var(--ds-border-strong)"
              tickLength={4}
              tickLabelProps={{
                fill: 'var(--ds-text-secondary)',
                className: 'type-note tabular-nums',
                fontSize: TICK_ROOM,
                textAnchor: 'middle',
                dominantBaseline: 'hanging',
                dy: '0.25em',
              }}
            />
            <AxisLeft
              scale={valueScale}
              stroke="var(--ds-border-strong)"
              strokeWidth={2}
              tickStroke="var(--ds-border-strong)"
              tickLength={4}
              tickLabelProps={{
                fill: 'var(--ds-text-secondary)',
                className: 'type-note tabular-nums',
                fontSize: TICK_ROOM,
                textAnchor: 'end',
                dominantBaseline: 'central',
                dx: '-0.25em',
              }}
            />
          </>
        )}
      </Group>
    </svg>
  );
}

/**
 * Brutalist categorical bar chart built with Visx primitives.
 *
 * Emits high-contrast, deterministic SVG geometry with 2px borders, theme-driven fills,
 * and monospace axis coordinates. Supports vertical and horizontal layouts and
 * responds dynamically to theme ladder swaps without canvas re-renders.
 */
export const BarChart = forwardRef<SVGSVGElement, BarChartProps>(function BarChart(
  { responsive = false, ...props },
  ref,
) {
  if (responsive) {
    return (
      // ParentSize fills 100% of its parent's height, which is zero in an
      // auto-height parent, and clips the chart (#306). Give it the chart's own.
      <ParentSize
        className={cn('w-full', props.className)}
        parentSizeStyles={{ width: '100%', height: props.height ?? 260 }}
      >
        {({ width: parentWidth }) => (
          <BarChartCanvas
            {...props}
            width={parentWidth > 0 ? parentWidth : (props.width ?? 500)}
            svgRef={ref}
          />
        )}
      </ParentSize>
    );
  }

  return <BarChartCanvas {...props} svgRef={ref} />;
});

BarChart.displayName = 'BarChart';
