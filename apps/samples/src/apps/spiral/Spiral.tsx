import { cn } from '@rtkelly-labs/design-system';
import { PLACES } from '../front/places';
import { ARMS } from './arms';

/** Three arms, one for each accent, that curl into each other and end round in the middle. */
export function Spiral({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-648 -648 1296 1296"
      aria-hidden="true"
      strokeLinejoin="round"
      className={cn('aspect-square max-w-none overflow-visible slate:stroke-surface-base slate:stroke-[4px] sketch:stroke-content-primary sketch:stroke-[1.75px]', className)}
    >
      {ARMS.map((path, arm) => <path key={path} d={path} vectorEffect="non-scaling-stroke" className={PLACES[arm]!.shape} />)}
    </svg>
  );
}
