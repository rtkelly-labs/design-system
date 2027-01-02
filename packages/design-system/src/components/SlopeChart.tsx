'use client';

import type { HTMLAttributes, MouseEvent, RefAttributes } from 'react';
import { pointIn, stepAlong, useChartCursor } from '../hooks/useChartCursor';
import { CHART_TEXT, chartFrame, useChartRoom } from '../hooks/useChartZoom';
import { useTextWidth } from '../hooks/useTextWidth';
import { ChartEmpty, ChartFigure } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { cutName, HALO, LINE, SPACE, valueNumbers, widest } from '../lib/chartText';
import { type Pair, readPairs } from '../lib/pairs';
import { Isolated } from '../lib/readout';
import { cn, recipe } from '../lib/recipe';
import { nudgeLabels } from '../lib/timeSeries';
import { slopeChart as slopeChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** How a number is written on the line of its row. */
type Say = (row: number, value: number) => string;

/** Over the lines, for the names of the two sides. */
const TOP = 28;
/** From a line's end to its words. Where they had to move, a thin line joins them. */
const GAP = 16;
const END = 7;
/** The least the lines have of the width before the names at the left give way. */
const ROOMY = 120;
/** The least they have at all. */
const TIGHT = 40;
const LOWEST = 200;

const slopeChart = recipe({ extend: chartParts });

export type SlopeChartRow = Pair;

export interface SlopeChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What the numbers are of, for a screen reader: `Load time by page, before and after`. */
  label: string;
  /** In any order. Each number has its own place. */
  rows: readonly SlopeChartRow[];
  /** What the left side is: `Before`, `2025`. */
  fromLabel: string;
  /** What the right side is: `After`, `2026`. */
  toLabel: string;
  /** The names of the rows to draw in colour. Default: the one that changed the most. */
  emphasis?: readonly string[];
  /** How a number is written. Default: in full. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'slopeChart'>;
}

/**
 * Two numbers for each name, as a line from one to the other: which went up, which went down, and which of them
 * crossed. The steeper a line, the larger the change. Each number is written at its end, so there is no axis.
 *
 * The lines are grey, and the one that changed the most is in colour. `emphasis` picks others.
 *
 * The chart is one tab stop, and Up, Down, Home and End go through the rows as they are on the right.
 *
 * To compare how far apart the two are, use `DumbbellChart`, which takes the same rows. For more than two moments use
 * `TimeSeriesChart`, or `RankChart` for who is ahead.
 *
 * @example
 * ```tsx
 * <SlopeChart
 *   label="Load time by page, before and after"
 *   fromLabel="Before"
 *   toLabel="After"
 *   rows={[
 *     { label: 'Search', from: 3.1, to: 1.4 },
 *     { label: 'Home', from: 1.2, to: 1.3 },
 *   ]}
 * />
 * ```
 */
export function SlopeChart({ ref, label, rows, fromLabel, toLabel, emphasis, formatValue, labels, className, ...props }: SlopeChartProps & RefAttributes<HTMLDivElement>) {
  const cursor = useChartCursor<string, number>();
  const { id } = cursor;
  const messages = useMessages('slopeChart', slopeChartMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const { ref: frameRef, width, zoom } = useChartRoom();
  const styles = slopeChart();
  const { pairs, write, signed, describe, most, finding, domain, empty } = readPairs(rows, [fromLabel, toLabel], { locale, formatValue }, messages);

  if (empty) {
    return <ChartEmpty ref={ref} data-slot="slope-chart" {...props} dir="ltr" className={styles.root({ className })} styles={styles}>{messages.empty}</ChartEmpty>;
  }

  const coloured = (row: number) => (emphasis ? emphasis.includes(pairs[row]!.name) : row === most);
  const sides = [pairs.flatMap(({ from }, row) => (from === undefined ? [] : [row])), pairs.flatMap(({ to }, row) => (to === undefined ? [] : [row]))] as const;
  const deep = Math.max(LOWEST, (Math.max(sides[0].length, sides[1].length) - 1) * LINE * 1.5);
  const y = (value: number) => deep * (1 - (value - domain[0]) / (domain[1] - domain[0]));

  const values = [sides[0].map((row) => pairs[row]!.from!), sides[1].map((row) => pairs[row]!.to!)] as const;
  const names = widest(measure, pairs.map(({ name }) => name), true);
  const around = GAP + SPACE;
  // With little room the names are at the right only, where a reader looks for how things are now, but for a row that is not there.
  const few = [Math.min(widest(measure, pairs.filter(({ to }) => to === undefined).map(({ name }) => name), true), width * 0.3), Math.max(40, Math.min(names, width * 0.4))] as const;
  /** What is left for the lines. */
  const between = (say: Say, beside: number) => width - sides.reduce((sum, side, end) => sum + widest(measure, side.map((row, i) => say(row, values[end]![i]!)), true) + around, beside);
  // Numbers lose digits before names lose their place, but not the ones that tell the two ends of a line apart.
  const ways = (formatValue ? [write] : [write, ...valueNumbers(values.flat(), locale)]).map((way): Say => (row, value) => {
    const { from, to, by } = pairs[row]!;
    return (by && way(from!) === way(to!) ? write : way)(value);
  });
  const say = ways.find((way) => between(way, 2 * names) >= ROOMY) ?? ways.find((way) => between(way, few[0] + few[1]) >= TIGHT) ?? ways.at(-1)!;
  const both = between(say, 2 * names) >= ROOMY;
  const rooms = both ? [names, names] as const : few;
  const left = widest(measure, sides[0].map((row, i) => say(row, values[0][i]!)), true) + around + rooms[0];
  const across = Math.max(TIGHT, between(say, rooms[0] + rooms[1]));

  const placed = sides.map((_, end) => nudgeLabels(values[end]!.map(y), LINE, 0, deep));
  const onRight = [...pairs.keys()].filter((row) => pairs[row]!.from !== undefined || pairs[row]!.to !== undefined).sort((a, b) => (pairs[b]!.to ?? pairs[b]!.from)! - (pairs[a]!.to ?? pairs[a]!.from)!);
  const { shown, grid } = cursor.among({
    find: (name) => onRight.find((row) => pairs[row]!.name === name),
    rest: pairs[most ?? onRight[0]!]!.name,
    idOf: (row) => `${id}-${row}`,
    go: (key, from) => {
      const to = stepAlong(key, onRight.indexOf(from), onRight.length - 1, 'y');
      return to === undefined ? undefined : pairs[onRight[to]!]!.name;
    },
  });
  /** What is the caller's in the sentence under the chart, and the number with a sign. */
  const namesIn = (row: number) => [pairs[row]!.name, fromLabel, toLabel, pairs[row]!.by === undefined ? '' : signed(pairs[row]!.by)];
  /** The line nearest over or under the pointer. */
  const under = (event: MouseEvent<SVGSVGElement>) => {
    const pointer = pointIn(event, width);
    const along = Math.max(0, Math.min(1, (pointer.x - left) / across));
    const at = (row: number) => {
      const { from, to } = pairs[row]!;
      if (from !== undefined && to !== undefined) return y(from + (to - from) * along);
      return (from !== undefined) === (along < 0.5) ? y((from ?? to)!) : Infinity;
    };
    const away = (row: number) => Math.abs(at(row) + TOP - pointer.y);
    const nearest = onRight.reduce((best, row) => (away(row) < away(best) ? row : best));
    return away(nearest) <= GAP ? pairs[nearest]!.name : undefined;
  };

  // Painted last, so no grey line covers one in colour.
  const painted = [...onRight].sort((a, b) => Number(coloured(a)) - Number(coloured(b)) || Number(a === shown) - Number(b === shown));
  return (
    <ChartFigure
      ref={ref}
      data-slot="slope-chart"
      {...props}
      dir="ltr"
      className={styles.root({ className })}
      chartId={id}
      styles={styles}
      frameRef={frameRef}
      summary={messages.summary({ rows: rows.length, finding })}
      readout={<Isolated text={shown === undefined ? finding : describe(shown)} names={(shown ?? most) === undefined ? [] : namesIn((shown ?? most)!)} />}
    >
      <svg role="grid" {...grid} aria-label={label} {...chartFrame(zoom, width, TOP + deep + LINE / 2)} className={styles.chart({ class: CHART_TEXT })} onMouseMove={(event) => cursor.point(under(event))}>
        <g aria-hidden="true">
          <text x={left} y={12} textAnchor="end" className="fill-content-secondary">{fromLabel}</text>
          <text x={left + across} y={12} className="fill-content-secondary">{toLabel}</text>
          <path d={`M${left} ${TOP - 6}V${TOP + deep}M${left + across} ${TOP - 6}V${TOP + deep}`} className="stroke-edge-default" />
        </g>
        {painted.map((row) => {
          const { name, from, to } = pairs[row]!;
          const strong = coloured(row);
          const here = row === shown;
          const fill = here ? 'fill-content-primary' : strong ? 'fill-accent-primary' : 'fill-content-muted';
          const stroke = here ? 'stroke-content-primary' : strong ? 'stroke-accent-primary' : 'stroke-content-muted';
          const words = cn('pointer-events-none', HALO, here || strong ? 'fill-content-primary' : 'fill-content-secondary', strong && 'type-strong');
          const ends = ([from, to] as const).map((value, end) => (value === undefined ? undefined : { value, at: y(value), said: placed[end]![sides[end]!.indexOf(row)]! }));
          return (
            <g key={name} role="row" data-emphasis={strong || undefined} transform={`translate(${left},${TOP})`}>
              <g id={`${id}-${row}`} role="gridcell" aria-label={describe(row)}>
                {from !== undefined && to !== undefined ? <line aria-hidden="true" x2={across} y1={y(from)} y2={y(to)} strokeWidth={strong ? 3 : here ? 2.5 : 1.5} className={stroke} /> : null}
                {ends.map((end, i) => end && <rect key={i} aria-hidden="true" data-part="end" x={(i === 0 ? 0 : across) - END / 2} y={end.at - END / 2} width={END} height={END} className={fill} />)}
              </g>
              {/* Outside the cell, whose name says it in full: a name that was cut is not a part of it. */}
              <g aria-hidden="true">
                {ends.map((end, i) => {
                  if (!end) return null;
                  const [x, way] = i === 0 ? [0, -1] as const : [across, 1] as const;
                  const number = <tspan className="type-strong">{say(row, end.value)}</tspan>;
                  // By itself, or a number after an Arabic name is drawn on the other side of it.
                  const named = <tspan className="[unicode-bidi:isolate]">{cutName(measure, name, rooms[i]!, strong)}</tspan>;
                  return (
                    <g key={i}>
                      {Math.abs(end.said - end.at) > 2 ? <line x1={x + way * (END / 2 + 1)} x2={x + way * (GAP - 3)} y1={end.at} y2={end.said} className="stroke-content-muted" /> : null}
                      <text x={x + way * GAP} y={end.said} textAnchor={i === 0 ? 'end' : 'start'} dominantBaseline="central" className={words}>
                        {i === 0 ? <>{both || to === undefined ? <>{named}{'  '}</> : null}{number}</> : <>{number}{'  '}{named}</>}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          );
        })}
      </svg>
    </ChartFigure>
  );
}
