import { cn, LatencyHeatmap, Pipeline, TimeSeriesChart } from '@rtkelly-labs/design-system';
import { PLACES } from '../front/places';
import { BANDS, RANGE, REQUESTS, STAGES } from './data';

/**
 * A chart asks how wide it is on screen, after the cube has scaled and sheared it, and draws that
 * wide before both. So its box is made wider or narrower by as much, and the chart comes out at
 * the 408 pixels a panel has.
 */
const CHART = 'w-[calc(408px/(0.866*var(--scale)))] [&_svg]:max-w-none';

/** A face for each place: how a square of 500 is sheared and moved to lie there, its outline in the mark, and what it carries. */
const FACES = [
  {
    lie: '[transform:matrix(0.866,-0.5,0.866,0.5,0,250)]',
    outline: '50,2 98,27 50,52 2,27',
    work: <Pipeline label="Release" stages={STAGES} />,
  },
  {
    lie: '[transform:matrix(0.866,0.5,0,1,0,250)]',
    outline: '2,27 50,52 50,102 2,77',
    work: <TimeSeriesChart className={CHART} title="Visits" showTitle={false} series={BANDS} range={RANGE} variant="stacked" curve="monotone" fillOpacity={1} legend="none" height={350} />,
  },
  {
    lie: '[transform:matrix(0.866,-0.5,0,1,433,500)]',
    outline: '98,27 50,52 50,102 98,77',
    work: <LatencyHeatmap className={CHART} points={REQUESTS} range={RANGE} columns={20} rows={10} cellGap={2} colorSteps={5} showLegend={false} height={330} />,
  },
] as const;

/**
 * One cube that is the page's index: each face is a link, and carries a component on a panel that
 * lifts when the link is pointed at. It is drawn at one size and scaled whole, so a component keeps
 * its proportions; `--vw` is the width of window at which that scale is 1.
 */
export function Cube({ className }: { className?: string }) {
  return (
    <nav aria-label="Places" className={cn('[--scale:tan(atan2(100vw,var(--vw)))]', className)}>
      <div className="relative h-[1000px] w-[866px] origin-top-left scale-[var(--scale)]">
        {PLACES.map(({ id, title, block }, side) => (
          <div
            key={id}
            className={cn('group/face absolute top-0 left-0 flex size-[500px] origin-top-left flex-col gap-4 p-6 outline-2 slate:outline-surface-base sketch:outline-content-primary', FACES[side]!.lie, block)}
          >
            <a href={`#${id}`} className="font-display text-[52px] leading-none font-bold tracking-[-0.02em] text-inherit no-underline [--ds-focus-width:0px] after:absolute after:inset-0 after:z-10 focus-visible:after:outline-4 focus-visible:after:-outline-offset-8 focus-visible:after:outline-current">
              {title}
            </a>
            {/* A picture of the component, not one to use: the face is a link. */}
            <div
              inert
              aria-hidden="true"
              className="min-h-0 grow overflow-hidden border-2 border-edge-strong bg-surface-base p-5 text-content-primary shadow-[6px_6px_0_var(--ds-edge-strong)] transition-[translate,box-shadow] duration-200 ease-[steps(2)] group-focus-within/face:-translate-2 group-focus-within/face:shadow-[14px_14px_0_var(--ds-edge-strong)] group-hover/face:-translate-2 group-hover/face:shadow-[14px_14px_0_var(--ds-edge-strong)] motion-reduce:transition-none"
            >
              {FACES[side]!.work}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}

/** The same cube, small, with one face filled in: which side of it this is. */
export function CubeMark({ side }: { side: number }) {
  return (
    <svg viewBox="0 0 100 104" aria-hidden="true" className="w-16 shrink-0 fill-none stroke-content-primary sm:w-24 lg:mr-3" strokeWidth={2.5} strokeLinejoin="round">
      {FACES.map(({ outline }, at) => <polygon key={outline} points={outline} className={at === side ? PLACES[side]!.shape : undefined} />)}
    </svg>
  );
}
