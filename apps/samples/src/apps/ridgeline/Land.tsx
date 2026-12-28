import { cn } from '@rtkelly-labs/design-system';
import { gone, hill, HILLS, mountain, SKY } from './ridges';

/** Every accent at full strength, on paper too: the title is cut out of them, and needs them solid. */
const FILL = ['fill-accent-primary', 'fill-accent-secondary', 'fill-accent-tertiary'];
const LINE = 'midnight:stroke-surface-base midnight:stroke-2 sm:midnight:stroke-4 sketch:stroke-content-primary sketch:stroke-[1.75px]';

const FAR = [1, 2, 0, 1].map((fill, at) => ({ path: mountain(at), fill: FILL[fill] }));
const NEAR = [2, 0, 1].map((fill, at) => ({ path: hill(at), fill: FILL[fill] }));

export function Mountains({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${SKY.width} ${SKY.height}`} preserveAspectRatio="none" aria-hidden="true" strokeLinejoin="round" className={cn('overflow-visible', LINE, className)}>
      {FAR.map(({ path, fill }) => <path key={path} d={path} vectorEffect="non-scaling-stroke" className={fill} />)}
    </svg>
  );
}

/** The hills, `steps` along from where they start. */
export function Hills({ steps, className }: { steps: number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${HILLS.width} ${HILLS.height}`} preserveAspectRatio="none" aria-hidden="true" strokeLinejoin="round" className={cn('overflow-visible', LINE, className)}>
      {NEAR.map(({ path, fill }, at) => (
        <path key={path} d={path} transform={`translate(${-gone(at, steps)} 0)`} vectorEffect="non-scaling-stroke" className={fill} />
      ))}
    </svg>
  );
}
