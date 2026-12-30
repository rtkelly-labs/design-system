import { useId } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { faces, LAND, landscape } from './peaks';

const LINE = 'slate:stroke-surface-base slate:stroke-[3px] sketch:stroke-content-primary sketch:stroke-[1.75px]';
/** On paper each accent has a strength of its own. Mixed, not see-through: a mountain hides what is behind it. */
const LIT = 'fill-accent-tertiary sketch:fill-[color-mix(in_srgb,var(--ds-accent-tertiary)_25%,var(--ds-surface-base))]';
const SHADE = 'fill-accent-secondary sketch:fill-[color-mix(in_srgb,var(--ds-accent-secondary)_55%,var(--ds-surface-base))]';

/** The bars cut out of the sun, each thicker than the one above. */
const BARS = [[8, 5], [26, 8], [46, 11], [69, 14]] as const;

/** A sun going down behind mountains, all of it drawn from one number. */
export function Picture({ seed, className }: { seed: number; className?: string }) {
  const disc = useId();
  const { peaks, sun } = landscape(seed);
  return (
    <div aria-hidden="true" className={cn('pointer-events-none overflow-hidden', className)}>
      <svg
        viewBox="-104 -104 208 208"
        style={{ left: `${sun.x * 100}%`, top: `${sun.y * 100}%` }}
        className={cn('absolute w-[54vw] -translate-1/2 sm:w-[38vw] lg:w-[min(33vw,68svh)]', LINE)}
      >
        <clipPath id={disc}><circle r="100" /></clipPath>
        <circle r="100" vectorEffect="non-scaling-stroke" className="fill-accent-primary" />
        <g clipPath={`url(#${disc})`} className="fill-surface-base">
          {BARS.map(([y, height]) => <rect key={y} x="-104" y={y} width="208" height={height} vectorEffect="non-scaling-stroke" />)}
        </g>
        <circle r="100" vectorEffect="non-scaling-stroke" className="fill-none" />
      </svg>
      <svg
        viewBox={`0 0 ${LAND.width} ${LAND.height}`}
        preserveAspectRatio="none"
        strokeLinejoin="round"
        className={cn('absolute right-0 bottom-0 h-full w-[230%] max-w-none sm:w-[150%] lg:w-full', LINE)}
      >
        {peaks.map((peak) => {
          const { lit, shade } = faces(peak);
          return (
            <g key={peak.at}>
              <path d={lit} vectorEffect="non-scaling-stroke" className={LIT} />
              <path d={shade} vectorEffect="non-scaling-stroke" className={SHADE} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
