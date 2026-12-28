import { cn } from '@rtkelly-labs/design-system';
import { DEGREES, ringPath, STEPS_PER_HOUR } from './dial';
import { onFace, TALKS } from './talks';

const GAP = 45;
/** The hole in the middle, as a share of one ring's width. */
const HOLE = 0.6;
const BAND = 100 / (TALKS.length + HOLE);

/** Written out in full so that Tailwind finds them. Paper steps down in strength every three rings. */
const FILL = [
  'fill-accent-primary', 'fill-accent-secondary', 'fill-accent-tertiary',
  'fill-accent-primary sketch:fill-accent-primary/55', 'fill-accent-secondary sketch:fill-accent-secondary/55', 'fill-accent-tertiary sketch:fill-accent-tertiary/55',
  'fill-accent-primary sketch:fill-accent-primary/25', 'fill-accent-secondary sketch:fill-accent-secondary/25', 'fill-accent-tertiary sketch:fill-accent-tertiary/25',
];
const RING = TALKS.map((_, ring) => ringPath(BAND * (ring + HOLE), BAND * (ring + 1 + HOLE), GAP));

/** Where every ring rests: its gap at the hour its talk begins. */
export const RESTING = TALKS.map(({ hour }) => onFace(hour) * STEPS_PER_HOUR);

/** The day as nine rings. The innermost is the first talk, and each is open at its own hour. */
export function Rings({ at, className }: { at: readonly number[]; className?: string }) {
  return (
    <svg viewBox="-101 -101 202 202" aria-hidden="true" className={cn('overflow-visible stroke-[5px] midnight:stroke-surface-base sketch:stroke-content-primary sketch:stroke-[1.75px]', className)}>
      {RING.map((path, ring) => (
        <path key={path} d={path} transform={`rotate(${at[ring]! * DEGREES})`} vectorEffect="non-scaling-stroke" className={FILL[ring]} />
      ))}
    </svg>
  );
}

/** One talk's own ring, on a face of its own. */
export function RingMark({ ring, className }: { ring: number; className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className={cn('midnight:stroke-none sketch:stroke-content-primary', className)} strokeWidth={2.5}>
      <path d={ringPath(24, 47, GAP)} transform={`rotate(${RESTING[ring]! * DEGREES})`} className={FILL[ring]} />
    </svg>
  );
}
