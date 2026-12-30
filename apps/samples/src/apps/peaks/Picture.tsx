import { useId } from 'react';
import type { CSSProperties } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { PLACES } from '../front/places';
import { faces, LAND, landscape } from './peaks';

const LINE = 'slate:stroke-surface-base slate:stroke-[3px] sketch:stroke-content-primary sketch:stroke-[1.75px]';
const [SUN, SHADE, LIT] = PLACES.map(({ shape }) => shape);

/** The bars cut out of the sun, each thicker than the one above. */
const BARS = [[8, 5], [26, 8], [46, 11], [69, 14]] as const;

/** A sun going down behind mountains, all of it drawn from one number. */
export function Picture({ seed, className }: { seed: number; className?: string }) {
  const disc = useId();
  const { peaks, sun, light } = landscape(seed);
  return (
    <div aria-hidden="true" className={cn('pointer-events-none overflow-hidden', className)}>
      <svg
        viewBox="-104 -104 208 208"
        style={{ left: `${sun.x * 100}%`, top: `${sun.y * 100}%`, '--size': sun.size } as CSSProperties}
        className={cn('absolute w-[calc(46vw*var(--size))] -translate-1/2 sm:w-[calc(38vw*var(--size))] sm:landscape:w-[calc(min(33vw,68svh)*var(--size))]', LINE)}
      >
        <clipPath id={disc}><circle r="100" /></clipPath>
        <circle r="100" vectorEffect="non-scaling-stroke" className={SUN} />
        <g clipPath={`url(#${disc})`} className="fill-surface-base">
          {BARS.map(([y, height]) => <rect key={y} x="-104" y={y} width="208" height={height} vectorEffect="non-scaling-stroke" />)}
        </g>
        <circle r="100" vectorEffect="non-scaling-stroke" className="fill-none" />
      </svg>
      <svg
        viewBox={`0 0 ${LAND.width} ${LAND.height}`}
        preserveAspectRatio="none"
        strokeLinejoin="round"
        className={cn('absolute right-0 bottom-0 h-full w-[230%] max-w-none *:*:[vector-effect:non-scaling-stroke] sm:w-[150%] sm:landscape:w-full', LINE)}
      >
        {peaks.map((peak) => {
          const { left, right, whole } = faces(peak);
          return (
            <g key={peak.at}>
              {/* An accent on paper is see-through, and a mountain hides what is behind it. */}
              <path d={whole} className="fill-surface-base stroke-none slate:hidden" />
              <path d={left} className={light === 'left' ? LIT : SHADE} />
              <path d={right} className={light === 'left' ? SHADE : LIT} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
