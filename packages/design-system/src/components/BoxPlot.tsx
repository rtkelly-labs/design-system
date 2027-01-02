'use client';

import { scaleLinear } from '@visx/scale';
import { type HTMLAttributes, type KeyboardEvent, type RefAttributes, useId, useMemo, useState } from 'react';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { useMeasuredWidth } from '../hooks/useMeasuredWidth';
import { useTextWidth } from '../hooks/useTextWidth';
import { type BoxSummary, boxDomain, FEWEST, numbersOf, summarise } from '../lib/boxes';
import { axisNumbers, cutName, exact, fitTicks, widest, withMinus } from '../lib/chartText';
import { recipe } from '../lib/recipe';
import { fillColor } from '../lib/seriesFills';
import { directionOf, isolate, Isolated } from '../lib/readout';
import { boxPlot as boxPlotMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** Width used before (or without) a measurement: jsdom, a server render. */
const FALLBACK_WIDTH = 640;
/** From one row to the next, and the height of a box in it. */
const ROW = 30;
const BOX = 14;
const TOP = 6;
/** Under the plot, for the axis. */
const BOTTOM = 26;
/** Between a name, or what is counted past the axis, and the plot. */
const GAP = 12;
const DOT = 3;
/** Strong enough to see, and light enough for the median's line to stand out on it. It hides the axis's lines. */
const FILL = fillColor({ role: 'var(--ds-accent-primary)', share: 0.45, lines: 0, readerLines: 0 });

const boxPlot = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1 type-note tabular-nums text-content-primary',
    frame: 'w-full min-w-0',
    chart: 'block max-w-full overflow-visible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    readout: 'm-0 min-h-[1.5em] text-content-secondary',
    empty: 'm-0 border border-dashed border-edge-default px-3 py-6 text-center text-content-muted',
  },
});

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
export function BoxPlot({ ref, label, rows, valueLabel, valueDomain, formatValue, labels, className, ...props }: BoxPlotProps & RefAttributes<HTMLDivElement>) {
  const id = useId();
  const messages = useMessages('boxPlot', boxPlotMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const zoom = useChartZoom();
  const [frameRef, measured] = useMeasuredWidth(FALLBACK_WIDTH);
  const width = Math.floor(measured / zoom);
  const styles = boxPlot();
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number>();
  const [focused, setFocused] = useState(false);

  const drawn = useMemo(() => rows.map(({ label: name, values, summary }) => {
    const box = summary ? numbersOf(summary) : summarise(values ?? []);
    const few = !summary && box !== undefined && box.count! < FEWEST ? values!.filter(Number.isFinite).sort((a, b) => a - b) : undefined;
    return { name, box, few };
  }), [rows]);
  const boxes = drawn.flatMap(({ box }) => box ?? []);

  if (boxes.length === 0) {
    return (
      <div ref={ref} data-slot="box-plot" data-empty="" {...props} dir="ltr" className={styles.root({ className })}>
        <p dir="auto" className={styles.empty()}>{messages.empty}</p>
      </div>
    );
  }

  // Six digits are enough of a fraction, such as a third, and a whole number keeps all of its own.
  const write = (value: number) => withMinus(formatValue ? formatValue(value) : exact(Number(Math.abs(value) < 1000 ? value.toPrecision(6) : value.toFixed(2)), locale));
  const domain = valueDomain ?? boxDomain(boxes);
  const past = drawn.map(({ box, few }) => {
    const dots = few ?? box?.outside ?? [];
    const [above, below] = [dots.filter((value) => value > domain[1]), dots.filter((value) => value < domain[0])];
    return [
      above.length > 0 ? messages.past({ count: above.length, most: write(above.reduce((a, b) => Math.max(a, b))) }) : '',
      below.length > 0 ? messages.pastLow({ count: below.length, least: write(below.reduce((a, b) => Math.min(a, b))) }) : '',
    ].filter(Boolean).join(' · ') || undefined;
  });
  const counted = past.filter((text) => text !== undefined);
  // For what is counted past the axis, and half of its last number.
  const right = Math.max(GAP, widest(measure, counted) + GAP, widest(measure, [valueLabel ?? '', write(domain[1])]) / 2);
  const left = Math.min(widest(measure, rows.map((row) => row.label)), width * 0.4, Math.max(0, width * 0.7 - right)) + GAP;
  const innerWidth = Math.max(10, width - left - right);
  const innerHeight = rows.length * ROW;
  const height = TOP + innerHeight + BOTTOM + (valueLabel ? 16 : 0);
  const { scale: x, ticks, write: writeTick } = fitTicks(measure, () => scaleLinear<number>({ domain: [...domain], range: [0, innerWidth] }), (at) => formatValue ?? axisNumbers(at, locale), 'x', innerWidth, { nice: !valueDomain && counted.length === 0 });
  const inside = (value: number) => value >= x.domain()[0]! && value <= x.domain()[1]!;

  const describe = ({ name: plain, box, few }: (typeof drawn)[number], held = (name: string) => name) => {
    const name = held(plain);
    if (!box) return messages.none({ name });
    if (few) return messages.few({ name, median: write(box.median), values: few.map(write).join(', ') });
    return messages.row({ name, median: write(box.median), q1: write(box.q1), q3: write(box.q3), far: box.outside?.length ?? 0, count: box.count });
  };
  const at = Math.min(active, rows.length - 1);
  const shown = hover !== undefined && hover < rows.length ? hover : focused ? at : undefined;

  const onKeyDown = (event: KeyboardEvent) => {
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setHover(undefined);
    setActive(Math.max(0, Math.min(rows.length - 1, to)));
  };

  return (
    <div ref={ref} data-slot="box-plot" {...props} dir="ltr" className={styles.root({ className })}>
      <p id={`${id}-summary`} className="sr-only">{messages.summary({ rows: rows.length })}</p>
      <div ref={frameRef} className={styles.frame()}>
        <svg
          role="grid"
          tabIndex={0}
          aria-label={label}
          aria-describedby={`${id}-summary`}
          aria-activedescendant={focused ? `${id}-${at}` : undefined}
          {...chartFrame(zoom, width, height)}
          className={styles.chart({ class: CHART_TEXT })}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onMouseLeave={() => setHover(undefined)}
        >
          <g aria-hidden="true" transform={`translate(${left},${TOP})`}>
            {ticks.map((tick) => (
              <g key={tick} transform={`translate(${x(tick)},0)`}>
                <line y2={innerHeight + 4} className="stroke-edge-subtle" />
                <text y={innerHeight + 18} textAnchor="middle" className="fill-content-muted">{withMinus(writeTick(tick))}</text>
              </g>
            ))}
            {valueLabel ? <text x={innerWidth} y={innerHeight + 36} textAnchor="end" className="fill-content-secondary">{valueLabel}</text> : null}
          </g>
          {/* A `valueDomain` can end in the middle of a box. Two more at each side are for the lines at the very edge. */}
          <clipPath id={`${id}-plot`}><rect x={-2} y={-ROW / 2} width={innerWidth + 4} height={ROW} /></clipPath>
          {drawn.map((row, i) => {
            const { name, box, few } = row;
            const dots = (few ?? box?.outside ?? []).filter(inside);
            return (
              <g key={name} role="row" transform={`translate(0,${TOP + i * ROW})`} onMouseEnter={() => setHover(i)}>
                {/* All of the row is there to point at, and its name says what is drawn over it. */}
                <rect id={`${id}-${i}`} role="gridcell" aria-label={describe(row)} width={width} height={ROW} fillOpacity={shown === i ? 1 : 0} className="fill-surface-raised" />
                <g aria-hidden="true">
                  <text x={left - GAP} y={ROW / 2} textAnchor="end" dominantBaseline="central" className={shown === i ? 'fill-content-primary' : 'fill-content-secondary'}>{cutName(measure, name, left - GAP + 1)}</text>
                  <g transform={`translate(${left},${ROW / 2})`}>
                    {box && !few ? (
                      <g clipPath={`url(#${id}-plot)`}>
                        <path data-part="whiskers" d={`M${x(box.low)} -4V4M${x(box.low)} 0H${x(box.q1)}M${x(box.q3)} 0H${x(box.high)}M${x(box.high)} -4V4`} fill="none" strokeWidth={1.5} className="stroke-content-secondary" />
                        <rect data-part="box" x={x(box.q1)} y={-BOX / 2} width={Math.max(1, x(box.q3) - x(box.q1))} height={BOX} fill={FILL} />
                      </g>
                    ) : null}
                    {dots.map((value, at) => <circle key={at} cx={x(value)} r={DOT} fillOpacity={0.55} className="fill-content-secondary" />)}
                    {box && inside(box.median) ? <line data-part="median" x1={x(box.median)} x2={x(box.median)} y1={-BOX / 2 - 3} y2={BOX / 2 + 3} strokeWidth={2.5} className="stroke-content-primary" /> : null}
                    {past[i] ? <text x={innerWidth + GAP} dominantBaseline="central" className="fill-content-secondary">{past[i]}</text> : null}
                  </g>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <p dir={directionOf(messages.howFew)} aria-hidden="true" data-part="readout" className={styles.readout()}>{shown === undefined ? (drawn.every(({ box, few }) => !box || few) ? messages.howFew : messages.how({ far: drawn.some(({ box, few }) => !few && box?.outside?.length), past: counted.length > 0, few: drawn.some(({ few }) => few) })) : <Isolated text={describe(drawn[shown]!, isolate)} />}</p>
    </div>
  );
}
