'use client';

import { GridColumns, GridRows } from '@visx/grid';
import { Group } from '@visx/group';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { useMeasuredWidth } from '../hooks/useMeasuredWidth';
import { useTextWidth } from '../hooks/useTextWidth';
import { scaleBand, scaleLinear } from '@visx/scale';
import { Bar } from '@visx/shape';
import {
  type KeyboardEvent,
  type Ref,
  type RefAttributes,
  type SVGProps,
  useId,
  useRef,
  useState,
} from 'react';
import { cn } from '../lib/recipe';
import { barChart as barChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';
import { type AccentToken, accentVar } from '../lib/theme';
import { exact, axisNumbers, breakNames, cutName, fitTicks, HALO, LINE, type TextWidth, valueNumbers, widest, withMinus } from '../lib/chartText';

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
  /** SVG coordinate height (default 260). Bars across are drawn taller when there are more names than it has lines for. */
  height?: number;
  /** Whether chart width dynamically tracks parent container width (default false). */
  responsive?: boolean;
  /** Which way the bars run (default 'vertical'). Upright bars turn sideways where their names or values do not fit under and over them. */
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
  /**
   * How a value is printed on its bar and read out. By default it is printed as exactly as there is room for, `12.8k`
   * from 10,000 up, and read out in full.
   */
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

/** Between the edge and what is drawn. */
const PAD = 12;

/** The focus ring an interactive bar draws, matching LatencyHeatmap's chart. */
const INTERACTIVE_BAR =
  'cursor-pointer hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary';

/** Between a bar's end and the value printed beyond it. */
const LABEL_GAP = 6;
/** The height of a printed value's line. */
const LABEL_HEIGHT = 14;
/** What a name across needs of the height. */
const ROW = 20;

/** The value axis's ends. Zero is always between them, and a row of zeros still has an axis. */
function valueEnds(values: readonly number[]): [low: number, high: number] {
  const low = Math.min(0, ...values);
  return [low, Math.max(0, ...values) || (low < 0 ? 0 : 1)];
}

/** Which way the bars run, how their names and values are written, and the room that leaves. */
function layOut({ data, width, height: wanted, orientation, showValues, valueDomain, formatValue, margin: given, measure, locale }: {
  data: readonly BarChartDatum[];
  width: number;
  height: number;
  margin: BarChartProps['margin'];
  measure: TextWidth;
  locale: string | undefined;
} & Required<Pick<BarChartProps, 'orientation' | 'showValues'>> & Pick<BarChartProps, 'valueDomain' | 'formatValue'>) {
  const names = data.map((d) => d.label);
  const values = data.map((d) => d.value);
  // Given ends stay as they are while the bars move, so what is written is decided from them.
  const ends = valueDomain ?? values;
  const domain = valueEnds(ends);
  const ways = formatValue ? [(value: number) => withMinus(formatValue(value))] : valueNumbers(ends, locale, valueDomain !== undefined);
  const room = (way: (value: number) => string) => widest(measure, [...values, ...(valueDomain ?? [])].map(way), true);

  const axisFor = (plot: number, along: 'x' | 'y', range: [number, number]) =>
    fitTicks(measure, () => scaleLinear<number>({ domain, range }), (ticks) => axisNumbers(ticks, locale), along, plot, { nice: !valueDomain });
  const top = PAD + (showValues ? 16 : 6);
  // What the axis takes beside upright bars. How much is under it is not known yet, so it is the widest for names of one
  // line or two, with and without values under negative bars.
  const under = [1, 2].flatMap((rows) => [LINE * rows, LINE * rows + LABEL_GAP + LABEL_HEIGHT]);
  const axisRoom = 10 + Math.max(...under.map((room) => {
    const plot = Math.max(0, wanted - top - PAD - 8 - room);
    const { ticks, write } = axisFor(plot, 'y', [plot, 0]);
    return widest(measure, ticks.map(write));
  }));
  // From the middle of one bar to the next: the scale keeps 0.3 of one clear at the ends.
  const step = (width - 2 * PAD - axisRoom) / (names.length + 0.3);
  const lines = breakNames(measure, names, step);
  const over = ways.find((way) => room(way) + 6 <= step);
  const across = orientation === 'horizontal' || !lines || (showValues && !over);
  const printed = (across ? ways.find((way) => room(way) <= width * 0.12) : over) ?? ways[ways.length - 1]!;

  const right = PAD + (showValues ? LABEL_GAP + room(printed) : 8);
  // A quarter of the width is for the bars, however little there is. The names give way.
  const nameRoom = Math.max(0, Math.min(widest(measure, names), width * 0.4, width * 0.75 - right - PAD - 10));
  const margin = given ?? (across
    ? { top: PAD, right, bottom: PAD + 20, left: PAD + nameRoom + 10 }
    : { top, right: PAD, bottom: PAD + 8 + LINE * Math.max(...lines.map((name) => name.length)), left: PAD + axisRoom });
  const height = across ? Math.max(wanted, names.length * ROW + margin.top + margin.bottom) : wanted;
  const xMax = Math.max(0, width - margin.left - margin.right);
  const yMax = Math.max(0, height - margin.top - margin.bottom);
  const length = across ? xMax : yMax;

  // Room past the last tick for the values printed under, or left of, the negative bars. A plot
  // that would lose more than half of itself to it prints them across the zero line instead,
  // where a negative bar leaves its row empty.
  const below = LABEL_GAP + (across ? widest(measure, [...values, ...(valueDomain ?? [])].filter((value) => value < 0).map(printed), true) : LABEL_HEIGHT);
  const labelsBeyond = below <= length / 2;
  const signed = domain[0] < 0;
  const labelRoom = signed && showValues && labelsBeyond ? below : 0;
  const { scale: valueScale, ticks, write } = axisFor(length - labelRoom, across ? 'x' : 'y', across ? [labelRoom, xMax] : [yMax - labelRoom, 0]);

  // A name that is not under its bar is cut to its room, and whole for a pointer to rest on.
  const written = across || !lines ? names.map((name) => [cutName(measure, name, nameRoom + 1)]) : lines;
  return { isHorizontal: across, printed, margin, height, xMax, yMax, valueScale, ticks, write, signed, labelsBeyond, written };
}

function ZeroLine({ at, length, vertical }: { at: number; length: number; vertical: boolean }) {
  const ends = vertical ? { x1: at, x2: at, y1: 0, y2: length } : { x1: 0, x2: length, y1: at, y2: at };
  return <line {...ends} stroke="var(--ds-border-strong)" strokeWidth={2} />;
}

interface InternalCanvasProps extends Omit<BarChartProps, 'responsive'> {
  svgRef?: Ref<SVGSVGElement>;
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
  formatValue,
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
  const messages = useMessages('barChart', barChartMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  // Roving tabindex: one bar is the tab stop, the arrows move it.
  const [active, setActive] = useState(0);
  const bars = useRef<(SVGRectElement | null)[]>([]);
  const interactive = onBarClick !== undefined;
  const valuesId = useId();

  if (!data || data.length === 0) {
    return (
      <svg
        ref={svgRef}
        direction="ltr"
        data-slot="barchart"
        {...chartFrame(zoom, width, outerHeight / zoom)}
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
          y={outerHeight / zoom / 2}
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

  const { isHorizontal, printed, margin, height, xMax, yMax, valueScale, ticks, write, signed, labelsBeyond, written } = layOut({
    data, width, height: outerHeight / zoom, orientation, showValues, valueDomain, formatValue, margin: customMargin, measure, locale,
  });
  const said = (d: BarChartDatum) => `${d.label}: ${formatValue ? formatValue(d.value) : exact(d.value, locale)}`;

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

  const zero = valueScale(0);

  return (
    <svg
      ref={svgRef}
      direction="ltr"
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
              tickValues={ticks}
              height={yMax}
              stroke="var(--ds-border-subtle)"
              strokeWidth={1}
            />
          ) : (
            <GridRows
              scale={valueScale}
              tickValues={ticks}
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
                {/* On hover, the whole name and the exact value. */}
                <title>{said(d)}</title>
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
                    className={cn('type-label tabular-nums', HALO)}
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
              {/* On hover, the whole name and the exact value. */}
              <title>{said(d)}</title>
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
                  className={cn('type-label tabular-nums', HALO)}
                >
                  {printed(d.value)}
                </text>
              )}
            </Group>
          );
        })}

        {/* Zero is no longer an edge of the plot, so it is drawn as the line the bars leave from. */}
        {signed && <ZeroLine at={zero} length={isHorizontal ? yMax : xMax} vertical={isHorizontal} />}

        {!signed && (isHorizontal
          ? <line y2={yMax} stroke="var(--ds-border-strong)" strokeWidth={2} />
          : <line x2={xMax} y1={yMax} y2={yMax} stroke="var(--ds-border-strong)" strokeWidth={2} />)}
        <g fill="var(--ds-text-secondary)">
          {data.map((d, index) => {
            const middle = (categoryScale(d.label) ?? 0) + categoryScale.bandwidth() / 2;
            return written[index]!.map((line, row) => isHorizontal
              ? <text key={`${index}-${row}`} x={-10} y={middle} textAnchor="end" dominantBaseline="central">{line}{line === d.label ? null : <title>{d.label}</title>}</text>
              : <text key={`${index}-${row}`} x={middle} y={yMax + 8 + LINE * row} textAnchor="middle" dominantBaseline="hanging">{line}</text>);
          })}
          {ticks.map((tick) => isHorizontal
            ? <text key={tick} x={valueScale(tick)} y={yMax + 8} textAnchor="middle" dominantBaseline="hanging">{write(tick)}</text>
            : <text key={tick} x={-8} y={valueScale(tick)} textAnchor="end" dominantBaseline="central">{write(tick)}</text>)}
        </g>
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
export function BarChart(
  { ref, responsive = false, ...props }: BarChartProps & RefAttributes<SVGSVGElement>,
) {
  const [wrapper, measured] = useMeasuredWidth(props.width ?? 500);
  if (responsive) return <div ref={wrapper} className={cn('w-full', props.className)}><BarChartCanvas {...props} width={measured} svgRef={ref} /></div>;

  return <BarChartCanvas {...props} svgRef={ref} />;
}
