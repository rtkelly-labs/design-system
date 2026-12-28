'use client';

import { useEffect, useState } from 'react';
import type { PointerEvent } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { type Cut, DEGREES, ringPath, stepTowards } from './rings';
import { TALKS } from './talks';

const HOLE = 0.9;
const BAND = 100 / (TALKS.length + HOLE);
const edge = (ring: number) => BAND * (ring + HOLE);
/** One step of the turn, in milliseconds. */
const STEP = 40;

/** Written out in full so that Tailwind finds them. Paper steps down in strength every three rings. */
const FILL = [
  'fill-accent-primary', 'fill-accent-secondary', 'fill-accent-tertiary',
  'fill-accent-primary sketch:fill-accent-primary/55', 'fill-accent-secondary sketch:fill-accent-secondary/55', 'fill-accent-tertiary sketch:fill-accent-tertiary/55',
  'fill-accent-primary sketch:fill-accent-primary/25', 'fill-accent-secondary sketch:fill-accent-secondary/25', 'fill-accent-tertiary sketch:fill-accent-tertiary/25',
];

/** An angle from 0 up to 360. */
const turned = (angle: number) => ((angle % 360) + 360) % 360;

/** Ten past ten, as clocks in shop windows are set. Neither hand gets to the outer rings. */
const SHORT: Cut = { angle: 305, reach: edge(5), from: 1.2, to: 5 };
const LONG: Cut = { angle: 60, reach: edge(7), from: 1.2, to: 5 };
const REST = LONG.angle / DEGREES;

/**
 * A wheel of nine rings, one for each talk, with two hands cut out of it. The page around it crops it.
 * The long hand comes round to the pointer and stays there, and the short one follows at a twelfth of the pace.
 */
export function Rings({ className }: { className?: string }) {
  const [towards, setTowards] = useState(REST);
  const [at, setAt] = useState(REST);

  useEffect(() => {
    if (at === towards) return;
    const timer = window.setTimeout(() => setAt(at + Math.sign(towards - at)), STEP);
    return () => window.clearTimeout(timer);
  }, [at, towards]);

  const point = (event: PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const angle = (Math.atan2(event.clientX - left - width / 2, top + height / 2 - event.clientY) * 180) / Math.PI;
    setTowards(stepTowards(at, angle));
  };
  const hands = [
    { ...SHORT, angle: turned(SHORT.angle + ((at - REST) * DEGREES) / 12) },
    { ...LONG, angle: turned(at * DEGREES) },
  ];

  return (
    <div aria-hidden="true" className={cn('aspect-square touch-pan-y', className)} onPointerMove={point} onPointerDown={point}>
      <svg viewBox="-100 -100 200 200" className="size-full overflow-visible midnight:stroke-surface-base midnight:stroke-[4px] sketch:stroke-content-primary sketch:stroke-[1.75px]" strokeLinejoin="round">
        {FILL.map((fill, ring) => (
          <path
            key={fill}
            d={ringPath(edge(ring), edge(ring + 1), hands.filter(({ reach }) => reach > edge(ring)))}
            vectorEffect="non-scaling-stroke"
            className={fill}
          />
        ))}
      </svg>
    </div>
  );
}

/** One talk's own ring, with a hand where the hour is on a clock. */
export function RingMark({ ring, className }: { ring: number; className?: string }) {
  const hand: Cut = { angle: (TALKS[ring]!.hour % 12) * 30, reach: 48.5, from: 1, to: 6 };
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className={cn('midnight:stroke-none sketch:stroke-content-primary', className)} strokeWidth={2.5} strokeLinejoin="round">
      <path d={ringPath(18, 48.5, [hand])} className={FILL[ring]} />
    </svg>
  );
}
