'use client';

import { type HTMLAttributes, type RefAttributes, useMemo } from 'react';
import { type BoxSummary, boxDomain, FEWEST_FOR_BOX, numbersOf, summarise } from '../lib/boxes';
import { ChartEmpty } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { inFull } from '../lib/chartText';
import { densityOf, swarm } from '../lib/density';
import { recipe } from '../lib/recipe';
import { RowChart, type RowPlot } from '../lib/RowChart';
import { fillColor } from '../lib/seriesFills';
import { boxPlot as boxPlotMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** The height of a box, and from one row to the next for each shape. */
const BOX = 14;
const ROWS = { box: 30, dots: 40, violin: 40, ridge: 34 };
const DOT = 3;
/** How many rows tall a hill can be. Some of it is over the row before, and the median of that one is still seen. */
const HILL = 1.25;
/** How many places across a row its shape is measured at. */
const PLACES = 96;
/** Strong enough to see, and light enough for the median's line to stand out on it. It hides the axis's lines. */
const FILL = fillColor({ role: 'var(--ds-accent-primary)', share: 0.45, lines: 0, readerLines: 0 });

const boxPlot = recipe({ extend: chartParts });

export interface BoxPlotRow {
  /** Each row's is its own. */
  label: string;
  /** Every number there is. With fewer than eight, each is a dot and there is no box. */
  values?: readonly number[];
  /** In place of `values`, when they are counted somewhere else, such as by a database. */
  summary?: BoxSummary;
}

export type { BoxSummary };

export interface BoxPlotProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What the numbers are of, for a screen reader: `Time to review, by team`. */
  label: string;
  /** From the top. Put them in an order that says something, such as by median. */
  rows: readonly BoxPlotRow[];
  /**
   * What is drawn for each row.
   * - `box`: the middle half, and the ones far out. The most exact to compare.
   * - `dots`: each number. For up to about a hundred in a row.
   * - `violin`: wide where many of them are. It shows two middles, which a box hides.
   * - `ridge`: the same as a hill, for many rows in an order, such as months.
   *
   * A row with fewer than eight numbers is dots, and one from a `summary` is a box. Default `box`.
   */
  shape?: 'box' | 'dots' | 'violin' | 'ridge';
  /** What the axis measures, written at its end: `Hours`. */
  valueLabel?: string;
  /** What the axis runs between. Default: the numbers. Set it when two charts are compared. */
  valueDomain?: readonly [min: number, max: number];
  /** How a number is written. Default: as `12.8k` on the axis, and in full where it is read out. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'boxPlot'>;
}

/**
 * How numbers are spread out, for each of several names: where the middle one is, where half of them are, and the ones
 * that are far out. Two averages can be the same when one team always takes a day and the other takes an hour or a week.
 *
 * A box has to be learned, so the line under the chart says how to read one. It also hides how many numbers there are,
 * so fewer than eight are drawn as they are. When one is so far out, at either side, that the boxes would be too small to
 * compare, it is counted at the end of its row and not drawn.
 *
 * A box can hide two middles, such as the quick and the slow of a cache. `shape` shows them, or each number.
 *
 * The chart is one tab stop, and Up, Down, Home and End go through its rows.
 *
 * For one set of numbers use `LatencyHistogram`, which also shows when they have two middles. For one number for each
 * name use `BarChart`.
 *
 * @example
 * ```tsx
 * <BoxPlot
 *   label="Time to review, by team"
 *   valueLabel="Hours"
 *   rows={[
 *     { label: 'Platform', values: [2, 3, 3, 4, 5, 6, 8, 9, 30] },
 *     { label: 'Web', summary: { low: 1, q1: 4, median: 9, q3: 20, high: 41 } },
 *   ]}
 * />
 * ```
 */
export function BoxPlot({ ref, label, rows, shape = 'box', valueLabel, valueDomain, formatValue, labels, className, ...props }: BoxPlotProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('boxPlot', boxPlotMessages, labels);
  const locale = useLocale();
  const styles = boxPlot();

  const drawn = useMemo(() => rows.map(({ label: name, values = [], summary }) => {
    if (summary) return { name, box: numbersOf(summary), shape: 'box' as const, sorted: [] };
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
    return { name, box: summarise(sorted), shape: sorted.length < FEWEST_FOR_BOX ? 'few' as const : shape, sorted };
  }), [rows, shape]);
  const boxes = drawn.flatMap(({ box }) => box ?? []);
  const domain = useMemo(() => valueDomain ?? boxDomain(drawn.flatMap(({ box }) => box ?? [])), [valueDomain, drawn]);
  const shapes = useMemo(() => {
    const places = Array.from({ length: PLACES + 1 }, (_, i) => domain[0] + ((domain[1] - domain[0]) * i) / PLACES);
    return drawn.map(({ shape: drawnAs, sorted }) => (drawnAs === 'violin' || drawnAs === 'ridge' ? densityOf(sorted, places, (domain[1] - domain[0]) / PLACES).map((dense, i) => [places[i]!, dense] as const) : []));
  }, [drawn, domain]);

  if (boxes.length === 0) {
    return <ChartEmpty ref={ref} data-slot="box-plot" {...props} dir="ltr" className={styles.root({ className })} styles={styles}>{messages.empty}</ChartEmpty>;
  }

  const write = inFull(locale, formatValue);
  /** What has a dot of its own. */
  const dotsOf = ({ box, shape: drawnAs, sorted }: (typeof drawn)[number]) => (drawnAs === 'few' || drawnAs === 'dots' ? sorted : box?.outside ?? []);
  const past = drawn.map((row) => {
    const dots = dotsOf(row);
    const [above, below] = [dots.filter((value) => value > domain[1]), dots.filter((value) => value < domain[0])];
    return [
      above.length > 0 ? messages.past({ count: above.length, most: write(above.reduce((a, b) => Math.max(a, b))) }) : '',
      below.length > 0 ? messages.pastLow({ count: below.length, least: write(below.reduce((a, b) => Math.min(a, b))) }) : '',
    ].filter(Boolean).join(' · ') || undefined;
  });
  const counted = past.some((text) => text !== undefined);

  const describe = (at: number) => {
    const { name, box, shape: drawnAs, sorted } = drawn[at]!;
    if (!box) return messages.none({ name });
    if (drawnAs === 'few') return messages.few({ name, median: write(box.median), values: sorted.map(write).join(', ') });
    return messages.row({ name, median: write(box.median), q1: write(box.q1), q3: write(box.q3), far: box.outside?.length ?? 0, count: box.count });
  };
  const has = (one: (typeof drawn)[number]['shape']) => drawn.some(({ box, shape: drawnAs }) => box && drawnAs === one);
  const resting = has('violin') || has('ridge') ? messages.howShape({ how: has('violin') ? 'wide' : 'high' })
    : has('box') ? messages.how({ far: drawn.some(({ box, shape: drawnAs }) => drawnAs === 'box' && box?.outside?.length), past: counted, few: has('few') || has('dots') }) : messages.howFew;

  const row = ROWS[shape];
  const draw = (at: number, { x, inside, clip }: RowPlot) => {
    const { box, shape: drawnAs } = drawn[at]!;
    if (!box) return null;
    const high = drawnAs === 'ridge' ? row * HILL : row / 2 - 3;
    // A ridge stands on its row's own line, and the others are around the middle of it.
    const base = drawnAs === 'ridge' ? row / 2 - 2 : 0;
    const edge = (side: 1 | -1) => shapes[at]!.map(([place, dense]) => `${x(place).toFixed(1)} ${(base - side * dense * high).toFixed(1)}`);
    const dots = dotsOf(drawn[at]!).filter(inside);
    const spread = drawnAs === 'dots' ? swarm(dots.map(x), 2 * DOT, Math.floor((row - 4) / (2 * DOT))) : [];
    // Up to the top of the hill, and across the others.
    const there = shapes[at]!.find(([place]) => place >= box.median)?.[1] ?? 0;
    const median = drawnAs === 'ridge' ? [base - Math.max(BOX, there * high), base] : [-BOX / 2 - 3, BOX / 2 + 3];
    return (
      <>
        {drawnAs === 'box' ? (
          <g clipPath={clip}>
            <path data-part="whiskers" d={`M${x(box.low)} -4V4M${x(box.low)} 0H${x(box.q1)}M${x(box.q3)} 0H${x(box.high)}M${x(box.high)} -4V4`} fill="none" strokeWidth={1.5} className="stroke-content-secondary" />
            <rect data-part="box" x={x(box.q1)} y={-BOX / 2} width={Math.max(1, x(box.q3) - x(box.q1))} height={BOX} fill={FILL} />
          </g>
        ) : null}
        {drawnAs === 'violin' ? <path data-part="violin" d={`M${[...edge(1), ...edge(-1).reverse()].join('L')}Z`} fill={FILL} /> : null}
        {drawnAs === 'ridge' ? <path data-part="ridge" d={`M${x(domain[0])} ${base}L${edge(1).join('L')}L${x(domain[1])} ${base}Z`} fill={FILL} strokeWidth={1.5} className="stroke-surface-base" /> : null}
        {drawnAs === 'violin' || drawnAs === 'ridge' ? null : dots.map((value, i) => <circle key={i} cx={x(value)} cy={(spread[i] ?? 0) * 2 * DOT} r={DOT} fillOpacity={0.55} className="fill-content-secondary" />)}
        {inside(box.median) ? <line data-part="median" x1={x(box.median)} x2={x(box.median)} y1={median[0]} y2={median[1]} strokeWidth={2.5} className="stroke-content-primary" /> : null}
      </>
    );
  };

  return (
    <RowChart
      ref={ref}
      data-slot="box-plot"
      {...props}
      className={styles.root({ className })}
      styles={styles}
      label={label}
      names={drawn.map(({ name }) => name)}
      describe={describe}
      resting={resting}
      summary={messages.summary({ rows: rows.length })}
      domain={domain}
      nice={!valueDomain && !counted}
      formatValue={formatValue}
      valueLabel={valueLabel}
      ends={past}
      height={row}
      top={shape === 'ridge' ? 6 + row * (HILL - 1) : undefined}
      draw={draw}
    />
  );
}
