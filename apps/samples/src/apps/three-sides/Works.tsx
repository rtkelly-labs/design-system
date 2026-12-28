import { LatencyHeatmap, Pipeline, TimeSeriesChart } from '@rtkelly-labs/design-system';
import { BANDS, RANGE, REQUESTS, STAGES } from './data';

/**
 * A chart asks how wide it is on screen, after the cube has scaled and sheared it, and draws that
 * wide before both. So its box is made wider or narrower by as much, and the chart comes out at
 * the 408 pixels a panel has.
 */
const CHART = 'w-[calc(408px/(0.866*var(--scale)))] [&_svg]:max-w-none';

export const WORKS = [
  <Pipeline key="pipeline" label="Release" stages={STAGES} />,
  <TimeSeriesChart key="bands" className={CHART} title="Visits" showTitle={false} series={BANDS} range={RANGE} variant="stacked" curve="monotone" fillOpacity={1} legend="none" height={350} />,
  <LatencyHeatmap key="heat" className={CHART} points={REQUESTS} range={RANGE} columns={20} rows={10} cellGap={2} colorSteps={5} showLegend={false} height={330} />,
];
