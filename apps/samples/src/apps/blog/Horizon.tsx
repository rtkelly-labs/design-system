import type { ReactNode } from 'react';
import { cn } from '@rtkelly-labs/design-system';

/** The sun, in its own units: its centre is 0,0 and the horizon crosses it below the middle. */
const R = 236;
const EDGE = 250;
const HORIZON = 90;

/** One camera for the floor: lines through the point under the sun, and rows at equal depths. */
const RAYS = Array.from({ length: 57 }, (_, i) => (i - 28) * 165);
const ROWS = Array.from({ length: 9 }, (_, i) => 100 / (1 + (8 - i) * 0.62));

/** The reflection's bars, thinner and further apart as they come nearer. */
function barsBelow(horizon: number) {
  const bars: { y: number; height: number }[] = [];
  for (let y = horizon + 7; y < EDGE; y += bars.at(-1)!.height + 4 + bars.length * 1.7) {
    bars.push({ y, height: Math.max(3, 13 - bars.length * 0.8) });
  }
  return bars;
}

/**
 * The sun down to the horizon, which is the bottom of what it is in. Centred on a parent with no width.
 * `horizon` is how far below its centre that is. `paper` is what fills it on Sketch.
 */
export function Sun({ className, horizon = HORIZON, paper = 'hatch' }: { className: string; horizon?: number; paper?: 'hatch' | 'tint' | 'none' }) {
  return (
    <svg viewBox={`${-EDGE} ${-EDGE} ${2 * EDGE} ${EDGE + horizon}`} className={cn('absolute bottom-0 max-w-none -translate-x-1/2 overflow-visible', className)}>
      <defs>
        <pattern id="horizon-hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V14" className="stroke-accent-primary" strokeWidth="5" />
        </pattern>
      </defs>
      <circle r={R} strokeWidth="18" className="fill-none stroke-accent-primary opacity-55 blur-lg sketch:hidden" />{/* ds-allow-form: the one light that may glow */}
      <circle r={R} className="fill-surface-base" />
      {paper === 'hatch' && <circle r={R} fill="url(#horizon-hatch)" className="slate:hidden" />}
      {paper === 'tint' && <circle r={R} className="fill-accent-primary/25 slate:hidden" />}
      <circle r={R} strokeWidth="12" className="fill-none stroke-accent-primary" />
    </svg>
  );
}

/** The floor in front of it: the grid, and the sun's reflection. `sunClassName` is what the sun is sized with. */
export function Floor({ sunClassName, horizon = HORIZON }: { sunClassName: string; horizon?: number }) {
  return (
    <>
      <svg
        viewBox="-1600 0 3200 100"
        preserveAspectRatio="none"
        className="absolute h-full w-[1600px] max-w-none -translate-x-1/2 fill-none stroke-edge-default [mask-image:linear-gradient(to_bottom,transparent_8%,black)] lg:w-[3200px]"
      >
        {RAYS.map((x) => <path key={x} d={`M0 0L${x} 100`} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}
        {ROWS.map((y) => <path key={y} d={`M-1600 ${y}H1600`} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}
      </svg>
      <svg viewBox={`${-EDGE} ${horizon} ${2 * EDGE} ${EDGE - horizon}`} className={cn('absolute top-0 max-w-none -translate-x-1/2', sunClassName)}>
        <defs>
          <clipPath id="horizon-bars">{barsBelow(horizon).map((bar) => <rect key={bar.y} x={-EDGE} width={2 * EDGE} {...bar} />)}</clipPath>
        </defs>
        <circle r={R + 6} clipPath="url(#horizon-bars)" className="fill-accent-primary opacity-65" />
      </svg>
    </>
  );
}

/**
 * The blog's sun and grid, with the page's title standing on the horizon and
 * whatever is said about it on the floor below.
 *
 * The ring is one circle made of two halves: a rim above the horizon, and its
 * reflection in bars below. The rim is lit in Slate and hatched in Sketch,
 * which are the same drawing on a screen and on paper.
 *
 * `middle` is a poster, for a short name. `side` leaves the left to a long
 * title, and on a narrow window to the title alone.
 */
export function Horizon({ sun, title, children }: { sun: 'middle' | 'side'; title: ReactNode; children: ReactNode }) {
  const middle = sun === 'middle';
  // A line with no width, where the sun is. All of the drawing is centred on it.
  const axis = cn('absolute inset-y-0 -z-10 w-0', middle ? 'left-1/2' : 'right-72');
  const size = middle ? 'w-[18.5rem] sm:w-[24rem] lg:w-[31rem]' : 'w-[25rem] max-lg:hidden';
  const pad = middle ? 'px-4 text-center' : 'px-6 lg:px-24';
  return (
    <header>
      <div
        className={cn(
          'relative isolate flex flex-col justify-end overflow-hidden border-b-4 border-edge-strong pt-12',
          middle ? 'min-h-[15rem] sm:min-h-[19rem] lg:min-h-[24rem]' : 'lg:min-h-[20rem]',
          pad,
        )}
      >
        <div aria-hidden="true" className={axis}>
          <Sun className={size} />
        </div>
        {title}
      </div>

      <div
        className={cn(
          'relative isolate overflow-hidden border-b-2 border-edge-strong',
          middle ? 'min-h-[7.5rem] pt-6 lg:min-h-[12rem] lg:pt-11' : 'pt-6 pb-6 lg:min-h-[9.5rem] lg:pt-10',
          pad,
        )}
      >
        <div aria-hidden="true" className={axis}>
          <Floor sunClassName={size} />
        </div>
        <div className="inline-block border-2 border-edge-strong bg-surface-base px-3 py-1">{children}</div>
      </div>
    </header>
  );
}

/** Keeps a title's letters clear of whatever is drawn behind them. */
export const CLEAR = '[-webkit-text-stroke:6px_var(--ds-surface-base)] [paint-order:stroke_fill] lg:[-webkit-text-stroke-width:10px]';
