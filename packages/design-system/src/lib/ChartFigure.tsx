import { type HTMLAttributes, memo, type ReactNode, type RefAttributes } from 'react';
import type { chartParts } from './chartParts';

interface Shared extends Omit<HTMLAttributes<HTMLDivElement>, 'title'>, RefAttributes<HTMLDivElement> {
  /** The chart's styles: `chartParts`, or a recipe that extends it. */
  styles: Pick<ReturnType<typeof chartParts>, 'title' | 'frame' | 'footer' | 'readout' | 'empty'>;
  /** Printed over the chart. */
  title?: string;
}

/**
 * A chart that is pinned left to right has words that are not, and each runs its own way (ADR 0025).
 * In one that follows the page, they follow it too.
 */
const ownWay = (dir: string | undefined) => (dir === 'ltr' ? 'auto' : undefined);

/** A chart with nothing to draw, and why. */
export const ChartEmpty = ({ styles, title, children, ...props }: Shared) => (
  <div data-empty="" {...props}>
    {title ? <p dir={ownWay(props.dir)} className={styles.title()}>{title}</p> : null}
    <p dir={ownWay(props.dir)} className={styles.empty()}>{children}</p>
  </div>
);

export interface ChartFigureProps extends Shared {
  /** From `useChartCursor`. */
  chartId: string;
  /** From `useChartRoom`, as `ref`. */
  frameRef: (node: HTMLDivElement | null) => void;
  /** What a screen reader is told of the whole chart. */
  summary: string;
  /** The line under the chart: the mark that is pointed at, or what to know with none. */
  readout: ReactNode;
  /** Beside the line: what the colours or the lines mean. */
  legend?: ReactNode;
}

/** Everything of a chart but its drawing, which is what it holds. */
export function ChartFigure({ chartId, styles, title, frameRef, summary, readout, legend, children, ...props }: ChartFigureProps) {
  const line = <p dir={ownWay(props.dir)} aria-hidden="true" data-part="readout" className={styles.readout()}>{readout}</p>;
  return (
    <div {...props}>
      {title ? <p dir={ownWay(props.dir)} aria-hidden="true" className={styles.title()}>{title}</p> : null}
      <p id={`${chartId}-summary`} className="sr-only">{summary}</p>
      <div ref={frameRef} className={styles.frame()}>{children}</div>
      {legend ? <div className={styles.footer()}>{line}{legend}</div> : line}
    </div>
  );
}

/** The numbers under a plot, or at its left, each with its line. It is drawn in the plot's own
 * coordinates, and is kept while the pointer moves when it is given the same scale and words. */
export const ChartTicks = memo(function ChartTicks({ side, ticks, at, write, across = 0, length = 0, gap = 18 }: {
  side: 'left' | 'bottom';
  ticks: readonly number[];
  /** Where a number is along its side. */
  at: (tick: number) => number;
  write: (tick: number) => string;
  /** How far a line runs over the plot from each number. */
  across?: number;
  /** Where the side is: the height of the plot, for the one under it. */
  length?: number;
  /** From the plot to the words under it. */
  gap?: number;
}) {
  return ticks.map((tick) => (side === 'left' ? (
    <g key={tick} transform={`translate(0,${at(tick)})`}>
      {across > 0 ? <line x2={across} className="stroke-edge-subtle" /> : <line x1={-4} className="stroke-edge-default" />}
      <text x={-8} textAnchor="end" dominantBaseline="central" className="fill-content-muted">{write(tick)}</text>
    </g>
  ) : (
    <g key={tick} transform={`translate(${at(tick)},${length})`}>
      {across > 0 ? <line y2={-across} className="stroke-edge-subtle" /> : null}
      <line y2={4} className="stroke-edge-default" />
      <text y={gap} textAnchor="middle" className="fill-content-muted">{write(tick)}</text>
    </g>
  )));
});
