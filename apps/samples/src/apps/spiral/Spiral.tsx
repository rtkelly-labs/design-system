import { cn } from '@rtkelly-labs/design-system';
import { armPath } from './spiral';

/** On paper each accent has a strength of its own. */
const FILL = ['fill-accent-primary', 'fill-accent-secondary sketch:fill-accent-secondary/55', 'fill-accent-tertiary sketch:fill-accent-tertiary/25'];
const ARM = FILL.map((_, arm) => armPath(arm));

/** Three arms, one for each accent, that curl into each other and end round in the middle. */
export function Spiral({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('aspect-square', className)}>
      <svg
        viewBox="-100 -100 200 200"
        strokeLinejoin="round"
        className="size-full overflow-visible midnight:stroke-surface-base midnight:stroke-[4px] sketch:stroke-content-primary sketch:stroke-[1.75px]"
      >
        {ARM.map((path, arm) => <path key={path} d={path} vectorEffect="non-scaling-stroke" className={FILL[arm]} />)}
      </svg>
    </div>
  );
}
