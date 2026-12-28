'use client';

import { useEffect, useState } from 'react';
import type { PointerEvent } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { type Cut, DEGREES, ringPath, shut, spread, turnHands } from './rings';
import { TALKS } from './talks';

const COUNT = TALKS.length;
const HOLE = 1.1;
const BAND = 100 / (COUNT + HOLE);
const edge = (ring: number) => BAND * (ring + HOLE);
/** One step of the turn, in milliseconds. */
const STEP = 40;

/** Written out in full so that Tailwind finds them. Paper steps down in strength every three rings. */
const FILL = [
  'fill-accent-primary', 'fill-accent-secondary', 'fill-accent-tertiary',
  'fill-accent-primary sketch:fill-accent-primary/55', 'fill-accent-secondary sketch:fill-accent-secondary/55', 'fill-accent-tertiary sketch:fill-accent-tertiary/55',
  'fill-accent-primary sketch:fill-accent-primary/25', 'fill-accent-secondary sketch:fill-accent-secondary/25', 'fill-accent-tertiary sketch:fill-accent-tertiary/25',
];
const RESTING = spread(COUNT);

/** The hand of each talk, which reaches out as far as that talk's own ring. */
const handAt = (hand: number, step: number): Cut => ({ angle: step * DEGREES, reach: edge(hand + 1), from: 0.5, to: 1.9 + hand * 0.45 });

/**
 * The upper half of nine rings, one for each talk, with nine hands cut out of them. Each hand is a ring
 * longer than the last, so their tips climb outwards in a spiral. Point at the rings and the hands shut
 * towards the pointer like a fan.
 */
export function Rings({ className }: { className?: string }) {
  const [towards, setTowards] = useState<number | null>(null);
  const [at, setAt] = useState<readonly number[]>(RESTING);

  useEffect(() => {
    const goals = towards === null ? RESTING : shut(COUNT, towards);
    if (at.every((step, hand) => step === goals[hand])) return;
    const timer = window.setTimeout(() => setAt(turnHands(at, goals)), STEP);
    return () => window.clearTimeout(timer);
  }, [at, towards]);

  const point = (event: PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { left, bottom, width } = event.currentTarget.getBoundingClientRect();
    const angle = (Math.atan2(event.clientX - left - width / 2, bottom - event.clientY) * 180) / Math.PI;
    setTowards(Math.round(angle / DEGREES));
  };

  return (
    <div aria-hidden="true" className={cn('aspect-[2/1] touch-pan-y', className)} onPointerMove={point} onPointerDown={point} onPointerLeave={() => setTowards(null)}>
      <svg viewBox="-100 -100 200 100" className="size-full overflow-visible midnight:stroke-surface-base midnight:stroke-[4px] sketch:stroke-content-primary sketch:stroke-[1.75px]" strokeLinejoin="round">
        {FILL.map((fill, ring) => (
          <path
            key={fill}
            d={ringPath(edge(ring), edge(ring + 1), at.map((step, hand) => handAt(hand, step)).slice(ring))}
            vectorEffect="non-scaling-stroke"
            className={fill}
          />
        ))}
      </svg>
    </div>
  );
}

/** One talk's own half ring, with its hand where it is in the picture. */
export function RingMark({ ring, className }: { ring: number; className?: string }) {
  const hand: Cut = { angle: RESTING[ring]! * DEGREES, reach: 48.5, from: 1, to: 5 };
  return (
    <svg viewBox="-50 -50 100 50" aria-hidden="true" className={cn('midnight:stroke-none sketch:stroke-content-primary', className)} strokeWidth={2.5} strokeLinejoin="round">
      <path d={ringPath(20, 48.5, [hand])} className={FILL[ring]} />
      <path d="M-48.5 -1.25H-20M20 -1.25H48.5" className="midnight:hidden" />
    </svg>
  );
}
