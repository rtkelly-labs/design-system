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
import { focusFromKey } from '../lib/focusFromKey';
import { cn } from '../lib/recipe';
import { barChart as barChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';
import { type BarEnd, KEY_ROW, placeBars, placeKey, SWATCH } from '../lib/bars';
import { fillColor, lineColor, type SeriesColorStrategy, seriesFills, TEXTURES } from '../lib/seriesFills';
import { type AccentToken, accentVar } from '../lib/theme';
import { exact, axisNumbers, breakNames, cutName, fitTicks, HALO, LINE, type TextWidth, valueNumbers, valuesAlong, widest, withMinus } from '../lib/chartText';

export interface BarChartDatum {
  label: string;
  value: number;
  /**
   * What the bar is one of, where a name has several: `Low`, `Medium` and `High` for each team. Bars with the same
   * label stand side by side, or on top of each other when `stacked`, and a key over the chart names them.
   */
  series?: string;
  /** Overrides the chart's colour for this bar. For a series, give it to each of its bars. */
  accent?: AccentToken;
}

export type { SeriesColorStrategy };

/** A line across the bars that they should reach, or stay under. */
export interface BarChartTarget {
  value: number;
  /** What the line is, for the key over the chart: `Target`. Its value is printed after it. */
  label: string;
}

export interface BarChartProps extends Omit<SVGProps<SVGSVGElement>, 'data' | 'target'> {
  /** Categorical data points with labels and numeric values. A negative value's bar runs the other way from zero. */
  data: BarChartDatum[];
  /** SVG coordinate width (default 500). */
  width?: number;
  /** SVG coordinate height (default 260). Drawn taller when names across, or the key, would leave no room for the bars. */
  height?: number;
  /** Whether chart width dynamically tracks parent container width (default false). */
  responsive?: boolean;
  /** Which way the bars run (default 'vertical'). Upright bars turn sideways where their names or values do not fit under and over them. */
  orientation?: 'vertical' | 'horizontal';
  /** Puts the bars of one label on top of each other, and prints their total. Use it when they add up to something. Default false: side by side. */
  stacked?: boolean;
  /**
   * What the colours of the series say. `categorical` (default) is for different things. `ordered` is for steps of one
   * thing, such as low to high: one hue, from light to strong, in the order of the series. `emphasis` puts one
   * series in colour and the rest in greys. Every set can be told apart without its hues. A series that is good or bad
   * says so with an intent as its `accent`.
   */
  colorStrategy?: SeriesColorStrategy;
  /** The series in their order, for the key, the colours and the bars. Default: as they first come in `data`, which is another order where the first label does not have them all. */
  seriesOrder?: readonly string[];
  /** The series `emphasis` is about. Default: the first. */
  emphasisSeries?: string;
  /** A line across every bar, named in the key. It is always on the axis, unless `valueDomain` leaves it out. */
  target?: BarChartTarget;
  /** Default accent token applied to bars without a series or an accent of their own (default 'primary'). */
  accent?: AccentToken;
  /** Whether to render background coordinate grid lines (default true). */
  showGrid?: boolean;
  /** Whether to render numeric value labels beside or above bars (default true). */
  showValues?: boolean;
  /**
   * What the value axis runs between, as given. Without it the axis fits the data, so it changes when the data does;
   * set it when the bars move, or when two charts are compared. Zero is always on it, because bars leave from there.
   * Bars that move keep the way they run, and a value loses decimals before it touches another. With a `formatValue` of
   * your own, give one that prints no value longer than the ends.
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
  /** The least space round the plot. A side is wider where the names or numbers on it need more. */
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
/** What each bar needs of it, where a name has several. */
const BAR = 18;
/** The least a key leaves for upright bars. */
const LEAST = 48;
/** The share of a name's room that is left clear. */
const CLEAR = 0.3;

/** The value axis's ends. Zero is always between them, and a row of zeros still has an axis. */
function valueEnds(values: readonly number[]): [low: number, high: number] {
  const low = Math.min(0, ...values);
  return [low, Math.max(0, ...values) || (low < 0 ? 0 : 1)];
}

/** Which way the bars run, how their names and values are written, and the room that leaves. */
function layOut({ names, slots, ends: barEnds, target, width, height: wanted, orientation, showValues, valueDomain, formatValue, margin: given, measure, locale, keyHeight }: {
  names: readonly string[];
  slots: number;
  ends: readonly BarEnd[];
  target: number | undefined;
  /** Over the plot, for the names of the series and the target. */
  keyHeight: number;
  width: number;
  height: number;
  margin: BarChartProps['margin'];
  measure: TextWidth;
  locale: string | undefined;
} & Required<Pick<BarChartProps, 'orientation' | 'showValues'>> & Pick<BarChartProps, 'valueDomain' | 'formatValue'>) {
  const values = barEnds.map((end) => end.value);
  // Given ends stay as they are while the bars move, so what is written is decided from them.
  const ends = valueDomain ?? values;
  const domain = valueEnds(valueDomain || target === undefined ? ends : [...values, target]);
  const ways = formatValue ? [(value: number) => withMinus(formatValue(value))] : valueNumbers(ends, locale, valueDomain !== undefined);
  const room = (way: (value: number) => string) => widest(measure, [...values, ...(valueDomain ?? [])].map(way), true);
  const least = keyHeight > 0 ? LEAST : 0;
  const atLeast = (side: 'top' | 'right' | 'bottom' | 'left', needed: number) => Math.max(given?.[side] ?? 0, needed);

  const axisFor = (plot: number, along: 'x' | 'y', range: [number, number]) =>
    fitTicks(measure, () => scaleLinear<number>({ domain, range }), (ticks) => axisNumbers(ticks, locale), along, plot, { nice: !valueDomain });
  const top = atLeast('top', PAD + keyHeight + (showValues ? 16 : 6));
  const bottomFor = (rows: number) => atLeast('bottom', PAD + 8 + LINE * rows);
  // What the axis takes beside upright bars. How much is under it is not known yet, so it is the widest for names of one
  // line or two, with and without values under negative bars.
  const under = [1, 2].flatMap((rows) => [bottomFor(rows), bottomFor(rows) + LABEL_GAP + LABEL_HEIGHT]);
  const axisRoom = 10 + Math.max(...under.map((room) => {
    const plot = Math.max(least, wanted - top - room);
    const { ticks, write } = axisFor(plot, 'y', [plot, 0]);
    return widest(measure, ticks.map(write));
  }));
  // From the middle of one name to the next: the scale keeps some of one clear at the ends.
  const beside = { left: atLeast('left', PAD + axisRoom), right: atLeast('right', PAD) };
  const step = (width - beside.left - beside.right) / (names.length + CLEAR);
  // A bar alone can print over the clear space beside it.
  const pitch = slots > 1 ? (step * (1 - CLEAR)) / slots : step;
  const lines = breakNames(measure, names, step);
  const over = ways.find((way) => room(way) + 6 <= pitch);
  const shortest = ways[ways.length - 1]!;
  // On a given axis, by the longest value there could be on it and not by the bars of this moment: they may be moving.
  const fits = valueDomain && !formatValue ? widest(measure, valuesAlong(valueDomain).map(shortest), true) + 6 <= pitch : over !== undefined;
  const across = orientation === 'horizontal' || !lines || (showValues && !fits);
  const printed = (across ? ways.find((way) => room(way) <= width * 0.12) : over) ?? shortest;

  const right = atLeast('right', PAD + (showValues ? LABEL_GAP + room(printed) : 8));
  // A quarter of the width is for the bars, however little there is. The names give way.
  // They have all of a left margin that is given.
  const nameRoom = Math.max(0, Math.min(widest(measure, names), Math.max((given?.left ?? 0) - PAD - 10, Math.min(width * 0.4, width * 0.75 - right - PAD - 10))));
  const margin = across
    ? { top: atLeast('top', PAD + keyHeight), right, bottom: atLeast('bottom', PAD + 20), left: atLeast('left', PAD + nameRoom + 10) }
    : { top, ...beside, bottom: bottomFor(Math.max(...lines.map((name) => name.length))) };
  const height = across ? Math.max(wanted, names.length * (slots > 1 ? slots * BAR / (1 - CLEAR) : ROW) + margin.top + margin.bottom) : Math.max(wanted, least + margin.top + margin.bottom);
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
  stacked = false,
  colorStrategy = 'categorical',
  seriesOrder,
  emphasisSeries,
  target,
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
  const [active, setActive] = useState<number>();
  const bars = useRef<(SVGRectElement | null)[]>([]);
  const interactive = onBarClick !== undefined;
  const id = useId();
  const valuesId = `${id}values`;

  if (!data || data.length === 0) {
    return (
      <svg
        ref={svgRef}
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
        direction="ltr"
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

  const { categories, series, slots, places, ends } = placeBars(data, stacked, seriesOrder);
  const write = (value: number) => (formatValue ? formatValue(value) : exact(value, locale));
  const said = (d: BarChartDatum) => `${d.label}${d.series ? `, ${d.series}` : ''}: ${write(d.value)}`;
  const aimed = target && `${target.label}: ${write(target.value)}`;
  const keyed = series.filter((name) => name !== '');
  const key = [...keyed, ...(aimed ? [aimed] : [])];
  const keyWords = key.map((name) => cutName(measure, name, width - 2 * PAD - SWATCH - 6));
  const keyAt = placeKey(measure, keyWords, width - 2 * PAD);
  const { isHorizontal, printed, margin, height, xMax, yMax, valueScale, ticks, write: writeTick, signed, labelsBeyond, written } = layOut({
    names: categories, slots, ends, target: target?.value, keyHeight: key.length > 0 ? KEY_ROW * (keyAt[keyAt.length - 1]!.row + 1) + 4 : 0,
    width, height: outerHeight / zoom, orientation, showValues, valueDomain, formatValue, margin: customMargin, measure, locale,
  });

  const categoryScale = scaleBand<string>({
    domain: categories,
    range: isHorizontal ? [0, yMax] : [0, xMax],
    padding: CLEAR,
  });
  const thick = categoryScale.bandwidth() / slots;
  const along = ({ category, slot }: { category: number; slot: number }) => (categoryScale(categories[category]!) ?? 0) + slot * thick;
  /** A bar's box, whichever way it runs. */
  const boxOf = (place: (typeof places)[number]) => {
    const [from, to] = [valueScale(place.from), valueScale(place.to)];
    const [start, length] = [Math.min(from, to), Math.abs(to - from)];
    return isHorizontal ? { x: start, y: along(place), width: length, height: thick } : { x: along(place), y: start, width: thick, height: length };
  };
  const fills = seriesFills(keyed.map((name) => data.find((d) => d.series === name)?.accent), colorStrategy, Math.max(0, keyed.indexOf(emphasisSeries ?? '')));
  const fillOf = (d: BarChartDatum) => {
    const at = keyed.indexOf(d.series ?? '');
    return d.accent || at < 0 ? accentVar(d.accent ?? accent) : fillColor(fills[at]!);
  };
  /** The lines over a colour, where colour alone would not tell one series from another. */
  const texture = (name: string | undefined, box: ReturnType<typeof boxOf>) => {
    const at = keyed.indexOf(name ?? '');
    const layer = (kind: 'lines' | 'readerLines', when: string) => (at >= 0 && fills[at]![kind] > 0 ? <rect {...box} fill={`url(#${id}${kind}${at})`} className={cn('pointer-events-none', when)} /> : null);
    return <>{layer('lines', 'reader-colors:hidden')}{layer('readerLines', 'hidden reader-colors:block')}</>;
  };
  const valueAt = (end: BarEnd, index: number) => {
    const below = end.value < 0 && labelsBeyond;
    const [tip, zero] = [valueScale(end.value), valueScale(0)];
    const middle = along(end) + thick / 2;
    const place = isHorizontal
      ? { x: below ? tip - LABEL_GAP : Math.max(zero, tip) + LABEL_GAP, y: middle, textAnchor: below ? 'end' as const : undefined, dominantBaseline: 'central' as const }
      : { x: middle, y: below ? tip + LABEL_GAP : Math.min(zero, tip) - LABEL_GAP, textAnchor: 'middle' as const, dominantBaseline: below ? 'hanging' as const : undefined };
    return <text key={index} data-part="value" {...place} fill="var(--ds-text-primary)" className={cn('type-label tabular-nums', HALO)}>{printed(end.value)}</text>;
  };

  // The bars as they stand, which the arrows go by.
  const inPlace = data.map((_, index) => index).sort((a, b) => places[a]!.category - places[b]!.category || series.indexOf(data[a]!.series ?? '') - series.indexOf(data[b]!.series ?? ''));
  const stop = active !== undefined && active < data.length ? active : inPlace[0];
  const moveTo = (index: number) => {
    setActive(index);
    focusFromKey(bars.current[index]);
  };
  const onBarKeyDown = (event: KeyboardEvent<SVGRectElement>, index: number) => {
    const at = inPlace.indexOf(index);
    const last = data.length - 1;
    let next: number | null = null;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = Math.min(last, at + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = Math.max(0, at - 1);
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
    moveTo(inPlace[next]!);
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
  // An axis that is given may end before it.
  const [least, most] = valueScale.domain() as [number, number];
  const aim = target && target.value >= least && target.value <= most && { at: valueScale(target.value), ends: isHorizontal ? { y1: 0, y2: yMax } : { x1: 0, x2: xMax } };

  return (
    <svg
      ref={svgRef}
      data-slot="barchart"
      {...chartFrame(zoom, width, height)}
      // A picture until the bars take input; then a group of buttons, since an
      // `img` hides its children from assistive technology. That hides the
      // printed values too, so a picture is described by them.
      role={interactive ? 'group' : 'img'}
      aria-label={ariaLabel ?? messages.label({ categories: categories.length })}
      aria-describedby={interactive ? undefined : valuesId}
      className={cn(
        'w-full max-w-full overflow-visible border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base',
        CHART_TEXT,
        className,
      )}
      {...props}
      direction="ltr"
    >
      {!interactive && <desc id={valuesId}>{[...data.map(said), ...(aimed ? [aimed] : [])].join(', ')}</desc>}
      {keyed.length > 1 && (
        <defs>{fills.flatMap((fill, i) => (['lines', 'readerLines'] as const).filter((kind) => fill[kind] > 0).map((kind) => (
          <pattern key={`${kind}${i}`} id={`${id}${kind}${i}`} width={6} height={6} patternUnits="userSpaceOnUse"><path d={TEXTURES[fill[kind] - 1]} stroke={lineColor(fill)} strokeWidth={1.5} /></pattern>
        )))}</defs>
      )}
      {key.map((name, i) => {
        const box = { x: PAD + keyAt[i]!.x, y: PAD + KEY_ROW * keyAt[i]!.row, width: SWATCH, height: SWATCH };
        const first = data.find((d) => d.series === name);
        return (
          <g key={name} data-part="key">
            {i < keyed.length && first
              ? <><rect {...box} fill={fillOf(first)} stroke="var(--ds-border-strong)" strokeWidth={1} />{texture(name, box)}</>
              : <line x1={box.x} x2={box.x + SWATCH} y1={box.y + SWATCH / 2} y2={box.y + SWATCH / 2} stroke="var(--ds-text-primary)" strokeWidth={2} strokeDasharray="5 3" />}
            <text x={box.x + SWATCH + 6} y={box.y + SWATCH / 2} dominantBaseline="central" fill="var(--ds-text-primary)">{keyWords[i]}{keyWords[i] === name ? null : <title>{name}</title>}</text>
          </g>
        );
      })}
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

        {data.map((d, index) => (
          <Group key={`bar-${d.label}-${index}`}>
            {/* On hover, the whole name and the exact value. */}
            <title>{said(d)}</title>
            <Bar {...boxOf(places[index]!)} fill={fillOf(d)} stroke="var(--ds-border-strong)" strokeWidth={2} {...barProps(d, index)} />
            {texture(d.series, boxOf(places[index]!))}
          </Group>
        ))}

        {/* Zero is no longer an edge of the plot, so it is drawn as the line the bars leave from. */}
        {signed && <ZeroLine at={zero} length={isHorizontal ? yMax : xMax} vertical={isHorizontal} />}

        {!signed && (isHorizontal
          ? <line y2={yMax} stroke="var(--ds-border-strong)" strokeWidth={2} />
          : <line x2={xMax} y1={yMax} y2={yMax} stroke="var(--ds-border-strong)" strokeWidth={2} />)}
        {/* Over the bars, and clear of their colour. */}
        {aim && ['var(--ds-surface-base)', 'var(--ds-text-primary)'].map((stroke, over) => (
          <line key={stroke} data-part={over ? 'target' : undefined} {...(isHorizontal ? { x1: aim.at, x2: aim.at } : { y1: aim.at, y2: aim.at })} {...aim.ends} stroke={stroke} strokeWidth={over ? 2 : 4} strokeDasharray={over ? '8 4' : undefined} className="pointer-events-none" />
        ))}
        {/* With no room under zero, the two totals of a pile would be in one place, and one of them alone would read as all of it. */}
        {showValues && ends.filter((end) => labelsBeyond || !ends.some((other) => other !== end && other.category === end.category && other.slot === end.slot)).map(valueAt)}
        <g fill="var(--ds-text-secondary)">
          {categories.map((name, index) => {
            const middle = (categoryScale(name) ?? 0) + categoryScale.bandwidth() / 2;
            return written[index]!.map((line, row) => isHorizontal
              ? <text key={`${index}-${row}`} x={-10} y={middle} textAnchor="end" dominantBaseline="central">{line}{line === name ? null : <title>{name}</title>}</text>
              : <text key={`${index}-${row}`} x={middle} y={yMax + 8 + LINE * row} textAnchor="middle" dominantBaseline="hanging">{line}</text>);
          })}
          {ticks.map((tick) => isHorizontal
            ? <text key={tick} x={valueScale(tick)} y={yMax + 8} textAnchor="middle" dominantBaseline="hanging">{writeTick(tick)}</text>
            : <text key={tick} x={-8} y={valueScale(tick)} textAnchor="end" dominantBaseline="central">{writeTick(tick)}</text>)}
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
