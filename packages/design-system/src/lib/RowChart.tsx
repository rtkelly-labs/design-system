'use client';

import { scaleLinear } from '@visx/scale';
import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { useLocale } from '../components/LocaleProvider';
import { stepAlong, useChartCursor } from '../hooks/useChartCursor';
import { CHART_TEXT, chartFrame, useChartRoom } from '../hooks/useChartZoom';
import { useTextWidth } from '../hooks/useTextWidth';
import { ChartFigure, ChartTicks } from './ChartFigure';
import type { chartParts } from './chartParts';
import { axisNumbers, cutName, fitTicks, widest, withMinus } from './chartText';
import { Isolated } from './readout';

/** Under the plot, for the axis. */
const BOTTOM = 26;
/** Between a name, or the words at the end of a row, and the plot. */
const GAP = 12;

export interface RowPlot {
  /** Where a number is across the plot. */
  x: (value: number) => number;
  /** Whether a number is on the axis. */
  inside: (value: number) => boolean;
  /** For `clipPath`, on what can go past the axis. */
  clip: string;
}

interface RowChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children'>, RefAttributes<HTMLDivElement> {
  styles: ReturnType<typeof chartParts>;
  label: string;
  /** From the top. Each is its own. */
  names: readonly string[];
  /** A row in words, for a screen reader and for the line under the chart. */
  describe: (row: number) => string;
  /** Under the chart, when no row is pointed at. */
  resting: string;
  /** The rows that `resting` names. */
  named?: readonly number[];
  /** The caller's other words in those sentences, such as what each of two marks is. */
  words?: readonly string[];
  summary: string;
  legend?: ReactNode;
  /** What the axis runs between. */
  domain: readonly [number, number];
  /** Whether it can end on a round number past that. */
  nice?: boolean;
  /** Whether its numbers are drawn. Without them, `ends` has to say how much. */
  axis?: boolean;
  /** How its numbers are written. Default: as `12.8k`. */
  formatValue?: (value: number) => string;
  /** What it measures. */
  valueLabel?: string;
  /** Words at the end of each row. */
  ends?: readonly (string | undefined)[];
  /** From one row to the next. */
  height?: number;
  /** Over the first row, for a mark that is taller than one. */
  top?: number;
  /** What is drawn in a row, from its middle and from the start of the plot. */
  draw: (row: number, plot: RowPlot) => ReactNode;
}

/**
 * Names down the side and one axis of numbers under them: the chart that a box, two joined squares and a step of a
 * total are all drawn in. A name is beside its marks and never turned, so it holds on a phone. Each row is one thing to
 * point at and to hear, and Up, Down, Home and End go through them.
 *
 * It stays left to right, and the line under it runs the way its own words do (ADR 0025).
 */
export function RowChart({ styles, label, names, describe, resting, named = [], words = [], summary, legend, domain, nice = true, axis = true, formatValue, valueLabel, ends = [], height: row = 30, top = 6, draw, ...props }: RowChartProps) {
  const cursor = useChartCursor<number>();
  const { id } = cursor;
  const locale = useLocale();
  const measure = useTextWidth();
  const { ref: frameRef, width, zoom } = useChartRoom();

  const said = ends.filter((text) => text !== undefined);
  // For the words at the end of a row, and half of the axis's last number.
  const right = Math.max(GAP, widest(measure, said) + GAP, axis ? widest(measure, [valueLabel ?? '', withMinus((formatValue ?? axisNumbers(domain, locale))(domain[1]))]) / 2 : 0);
  const left = Math.min(widest(measure, names), width * 0.4, Math.max(0, width * 0.7 - right)) + GAP;
  const across = Math.max(10, width - left - right);
  const down = names.length * row;
  const { scale: x, ticks, write } = fitTicks(measure, () => scaleLinear<number>({ domain: [...domain], range: [0, across] }), (at) => formatValue ?? axisNumbers(at, locale), 'x', across, { nice });
  // A round end can be a last digit short of the number it was made for.
  const [from, to] = [Math.min(x.domain()[0]!, domain[0]), Math.max(x.domain()[1]!, domain[1])];
  const plot: RowPlot = { x, inside: (value) => value >= from && value <= to, clip: `url(#${id}-plot)` };

  const { shown, grid } = cursor.among({
    find: (at) => (at < names.length ? at : undefined),
    rest: 0,
    idOf: (at) => `${id}-${at}`,
    go: (key, at) => stepAlong(key, at, names.length - 1, 'y'),
  });

  // A name is not in the language of the sentence. The end of a row can be a number with a sign, which would go to the other side of it.
  const theirs = (shown === undefined ? named : [shown]).flatMap((row) => [names[row]!, ends[row] ?? '']);

  return (
    <ChartFigure {...props} dir="ltr" chartId={id} styles={styles} frameRef={frameRef} summary={summary} legend={legend} readout={<Isolated text={shown === undefined ? resting : describe(shown)} names={[...theirs, ...words]} />}>
      <svg role="grid" {...grid} aria-label={label} {...chartFrame(zoom, width, top + down + (axis ? BOTTOM + (valueLabel ? 16 : 0) : 0))} className={styles.chart({ class: CHART_TEXT })}>
        {axis ? (
          <g aria-hidden="true" transform={`translate(${left},${top})`}>
            <ChartTicks side="bottom" ticks={ticks} at={x} write={(tick) => withMinus(write(tick))} across={down} length={down} />
            {valueLabel ? <text x={across} y={down + 36} textAnchor="end" className="fill-content-secondary">{valueLabel}</text> : null}
          </g>
        ) : null}
        {/* An axis that is given can end in the middle of a mark. Two more at each side are for the lines at the very edge. */}
        <clipPath id={`${id}-plot`}><rect x={-2} y={-2 * row} width={across + 4} height={4 * row} /></clipPath>
        {names.map((name, i) => (
          <g key={name} role="row" transform={`translate(0,${top + i * row})`} onMouseEnter={() => cursor.point(i)}>
            {/* All of the row is there to point at, and its name says what is drawn over it. */}
            <rect id={`${id}-${i}`} role="gridcell" aria-label={describe(i)} width={width} height={row} fillOpacity={shown === i ? 1 : 0} className="fill-surface-raised" />
            <g aria-hidden="true">
              <text x={left - GAP} y={row / 2} textAnchor="end" dominantBaseline="central" className={shown === i ? 'fill-content-primary' : 'fill-content-secondary'}>{cutName(measure, name, left - GAP + 1)}</text>
              <g transform={`translate(${left},${row / 2})`}>
                {draw(i, plot)}
                {ends[i] ? <text x={across + GAP} dominantBaseline="central" className="fill-content-secondary">{ends[i]}</text> : null}
              </g>
            </g>
          </g>
        ))}
      </svg>
    </ChartFigure>
  );
}
