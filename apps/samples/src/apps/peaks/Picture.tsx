import { useId } from 'react';
import type { CSSProperties } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { PLACES } from '../front/places';
import { landscape } from './appeal';
import { faces, LAND } from './peaks';
import type { Peak, Wish } from './peaks';

const LINE = 'slate:stroke-surface-base slate:stroke-[3px] sketch:stroke-content-primary sketch:stroke-[1.75px]';
const [SUN, SHADE, LIT] = PLACES.map(({ shape }) => shape);

/** The bars cut out of the sun, each thicker than the one above. */
const BARS = [[8, 5], [26, 8], [46, 11], [69, 14]] as const;

const farFirst = (a: Peak, b: Peak) => b.high - a.high;

/**
 * A sun going down behind mountains, all of it drawn from one number and whatever `wish` settles.
 * `--land` is how many times wider than its box the picture is: under the words, only the right of it shows.
 */
export function Picture({ seed, wish, className }: { seed: number; wish?: Wish; className?: string }) {
  const disc = useId();
  const { far, near, sun, light } = landscape(seed, wish);
  return (
    <div aria-hidden="true" className={cn('pointer-events-none overflow-hidden [--land:2.3] sm:[--land:1.5] sm:landscape:[--land:1]', className)}>
      <svg
        viewBox="-104 -104 208 208"
        style={{ left: `calc(100% - ${(1 - sun.x) * 100}% * var(--land))`, top: `${sun.y * 100}%`, '--size': sun.size } as CSSProperties}
        className={cn('absolute w-[calc(60vw*var(--size))] max-w-none -translate-1/2 sm:w-[calc(44vw*var(--size))] sm:landscape:w-[calc(min(33vw,68svh)*var(--size))]', LINE)}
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
        className={cn('absolute right-0 bottom-0 h-full w-[calc(100%*var(--land))] max-w-none *:*:[vector-effect:non-scaling-stroke]', LINE)}
      >
        {[...[...far].sort(farFirst), ...[...near].sort(farFirst)].map((peak) => {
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
