'use client';

import { type HTMLAttributes, type RefAttributes, useMemo } from 'react';
import { DIMMED } from '../constants/drawing';
import { stepAlong, useChartCursor } from '../hooks/useChartCursor';
import { CHART_TEXT, chartFrame, useChartRoom } from '../hooks/useChartZoom';
import { useTextWidth } from '../hooks/useTextWidth';
import { ChartEmpty, ChartFigure } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { cutName, inFull, LINE, percent, SPACE, widest } from '../lib/chartText';
import { Isolated } from '../lib/readout';
import { cn, recipe } from '../lib/recipe';
import { type Flow, type FlowBand, type FlowNode, layOutFlows } from '../lib/sankey';
import { sankeyChart as sankeyChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** How wide a name's bar is, and how far apart two are in a column: enough for a line of text beside each. */
const BAR = 8;
const APART = LINE + 3;
/** For each name of the longest column, and the least and the most of the whole. */
const EACH = 44;
const [LOWEST, HIGHEST] = [200, 560];

const sankeyChart = recipe({ extend: chartParts });

export type SankeyChartFlow = Flow;

export interface SankeyChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What flows, for a screen reader: `Where visitors went, in May`. */
  label: string;
  /**
   * How much goes from one name to another. A name is put to the right of everything that comes into it, so its place
   * does not have to be given. The two of a pair that is given twice are added up.
   */
  flows: readonly SankeyChartFlow[];
  /** Names to follow. What goes through them is in the accent, and the rest is grey. */
  emphasis?: readonly string[];
  /** How a number is written. Default: in full. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'sankeyChart'>;
}

/** From the right of one bar to the left of another, level at both ends. */
const bandPath = ({ y0, y1, thick }: FlowBand, x0: number, x1: number) => {
  const half = (x0 + x1) / 2;
  // So thin that it would not be seen.
  const deep = Math.max(1, thick);
  return `M${x0} ${y0}C${half} ${y0} ${half} ${y1} ${x1} ${y1}V${y1 + deep}C${half} ${y1 + deep} ${half} ${y0 + deep} ${x0} ${y0 + deep}Z`;
};

/**
 * Where something goes, in bands as wide as how much of it there is: visitors from page to page, money from budget to
 * budget, requests from service to service. It is for the shape of the whole. Two bands that are not side by side are
 * hard to compare, so each number is read out.
 *
 * The chart is one tab stop. Right goes to where the most goes, Left to where the most came from, and Up, Down, Home
 * and End go through a column.
 *
 * Nothing can go back to an earlier step. The smallest flow of a loop is left out, and the chart says so.
 *
 * For one way through, where some are lost at each step, use `FunnelChart`. Past about thirty flows the bands cannot be
 * followed: use `HeatGrid`, with a row for each name they come from.
 *
 * @example
 * ```tsx
 * <SankeyChart
 *   label="Where visitors went, in May"
 *   flows={[
 *     { from: 'Search', to: 'Docs', value: 420 },
 *     { from: 'Search', to: 'Pricing', value: 180 },
 *     { from: 'Docs', to: 'Signed up', value: 95 },
 *   ]}
 * />
 * ```
 */
export function SankeyChart({ ref, label, flows, emphasis, formatValue, labels, className, ...props }: SankeyChartProps & RefAttributes<HTMLDivElement>) {
  const cursor = useChartCursor<string | FlowBand, FlowNode | FlowBand>();
  const { id } = cursor;
  const messages = useMessages('sankeyChart', sankeyChartMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const { ref: frameRef, width, zoom } = useChartRoom();
  const styles = sankeyChart();

  const { columns, bands, loops, height } = useMemo(() => {
    const longest = Math.max(0, ...layOutFlows(flows, 1, 0).columns.map((column) => column.length));
    const high = Math.max(LOWEST, Math.min(HIGHEST, longest * EACH));
    return { ...layOutFlows(flows, high, APART), height: high };
  }, [flows]);

  if (bands.length === 0) {
    return <ChartEmpty ref={ref} data-slot="sankey-chart" {...props} dir="ltr" className={styles.root({ className })} styles={styles}>{loops > 0 ? `${messages.empty} ${messages.loops({ count: loops })}` : messages.empty}</ChartEmpty>;
  }

  const nodes = columns.flat();
  const last = columns.length - 1;
  const write = inFull(locale, formatValue);
  const ends = (joined: readonly FlowBand[], end: 'from' | 'to') => joined.map((band) => messages.end({ name: band[end].name, value: write(band.value) })).join(', ');
  const describe = (mark: FlowNode | FlowBand) => ('name' in mark
    ? messages.node({ name: mark.name, value: write(mark.value), from: ends(mark.into, 'from'), to: ends(mark.out, 'to') })
    : messages.flow({ from: mark.from.name, to: mark.to.name, value: write(mark.value), share: percent(mark.value, mark.from.value, locale) }));
  /** The caller's names in that, in the order they are said. A flow says where it is from twice. */
  const namesIn = (mark: FlowNode | FlowBand) => ('name' in mark
    ? [mark.name, ...mark.into.map((band) => band.from.name), ...mark.out.map((band) => band.to.name)]
    : [mark.from.name, mark.to.name, mark.from.name]);
  const finding = [messages.most({ flow: describe(bands[0]!) }), loops > 0 ? messages.loops({ count: loops }) : ''].filter(Boolean).join('. ');

  // The names of the first column and the last are outside, and the others are over the bands.
  const room = (column: FlowNode[]) => Math.min(widest(measure, column.flatMap(({ name, value }) => [name, write(value)])), width * 0.28) + SPACE;
  const [left, right] = [room(columns[0]!), room(columns[last]!)];
  const apart = Math.max(BAR, (width - left - right - BAR) / last);
  const xOf = (node: FlowNode) => left + node.column * apart;
  const roomOf = ({ column }: FlowNode) => (column === 0 ? left : column === last ? right : apart - BAR) - SPACE;

  const { shown, grid } = cursor.among({
    find: (key) => (typeof key === 'string' ? nodes.find(({ name }) => name === key) : bands.find((band) => band === key)),
    rest: bands[0]!.from.name,
    idOf: (mark) => `${id}-${'name' in mark ? nodes.indexOf(mark) : ''}`,
    go: (key, from) => {
      if (!('name' in from)) return undefined;
      // To the largest it is joined to in the next column, or the one beside it: a flow may go past a column, and its names are still to be read.
      if (key === 'ArrowRight' || key === 'ArrowLeft') {
        const [next, others] = key === 'ArrowRight' ? [columns[from.column + 1], from.out.map((band) => band.to)] : [columns[from.column - 1], from.into.map((band) => band.from)];
        const middle = ({ y, height: high }: FlowNode) => y + high / 2;
        return (others.find((node) => next?.includes(node)) ?? next?.reduce((a, b) => (Math.abs(middle(b) - middle(from)) < Math.abs(middle(a) - middle(from)) ? b : a)))?.name;
      }
      const column = columns[from.column]!;
      const to = stepAlong(key, column.indexOf(from), column.length - 1, 'y');
      return to === undefined ? undefined : column[to]!.name;
    },
  });
  const joined = (band: FlowBand) => shown === undefined || band === shown || band.from === shown || band.to === shown;
  const lit = (node: FlowNode) => shown === undefined || node === shown || ('name' in shown ? [...node.into, ...node.out].some(joined) : shown.from === node || shown.to === node);
  const followed = (band: FlowBand) => !emphasis || emphasis.includes(band.from.name) || emphasis.includes(band.to.name);

  return (
    <ChartFigure
      ref={ref}
      data-slot="sankey-chart"
      {...props}
      dir="ltr"
      className={styles.root({ className })}
      chartId={id}
      styles={styles}
      frameRef={frameRef}
      summary={messages.summary({ names: nodes.length, flows: bands.length, finding })}
      readout={<Isolated text={shown ? describe(shown) : finding} names={namesIn(shown ?? bands[0]!)} />}
    >
      <svg role="grid" {...grid} aria-label={label} {...chartFrame(zoom, width, height)} className={styles.chart({ class: CHART_TEXT })}>
        {/* Each is read out with the names at its ends. */}
        <g aria-hidden="true">
          {[...bands].sort((a, b) => Number(followed(a)) - Number(followed(b))).map((band) => (
            <path
              key={JSON.stringify([band.from.name, band.to.name])}
              data-part="band"
              d={bandPath(band, xOf(band.from) + BAR, xOf(band.to))}
              opacity={joined(band) ? 1 : DIMMED}
              className={cn(followed(band) ? (shown && joined(band) ? 'fill-accent-primary/45' : 'fill-accent-primary/27') : 'fill-content-secondary/20')}
              onMouseEnter={() => cursor.point(band)}
            />
          ))}
        </g>
        {columns.map((column, at) => (
          <g key={at} role="row">
            {column.map((node) => {
              const wide = roomOf(node);
              const before = at === 0;
              const two = node.height >= 2 * LINE;
              const middle = node.y + node.height / 2;
              return (
                <g key={node.name} opacity={lit(node) ? 1 : DIMMED} onMouseEnter={() => cursor.point(node.name)}>
                  {/* All of its name is there to point at too. */}
                  <rect id={`${id}-${nodes.indexOf(node)}`} role="gridcell" aria-label={describe(node)} x={before ? 0 : xOf(node)} y={middle - Math.max(node.height, LINE) / 2} width={BAR + SPACE + wide} height={Math.max(node.height, LINE)} fillOpacity={0} />
                  <rect aria-hidden="true" data-part="node" x={xOf(node)} y={node.y} width={BAR} height={Math.max(1, node.height)} pointerEvents="none" className="fill-content-primary" />
                  <text aria-hidden="true" x={xOf(node) + (before ? -SPACE : BAR + SPACE)} y={middle - (two ? LINE / 2 : 0)} textAnchor={before ? 'end' : 'start'} dominantBaseline="central" pointerEvents="none" className="fill-content-primary">
                    {cutName(measure, node.name, wide)}
                    {two ? <tspan x={xOf(node) + (before ? -SPACE : BAR + SPACE)} dy={LINE} className="fill-content-secondary">{cutName(measure, write(node.value), wide)}</tspan> : null}
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </ChartFigure>
  );
}
