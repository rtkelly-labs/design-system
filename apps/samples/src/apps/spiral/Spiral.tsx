'use client';

import { useEffect, useState } from 'react';
import type { PointerEvent } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { armPath, DEGREES, handPath, stepTowards } from './spiral';

/** One step of the turn, in milliseconds. */
const STEP = 40;
/** On paper each accent has a strength of its own. */
const FILL = ['fill-accent-primary', 'fill-accent-secondary sketch:fill-accent-secondary/55', 'fill-accent-tertiary sketch:fill-accent-tertiary/25'];
const ARM = FILL.map((_, arm) => armPath(arm));
/** Where the hands rest. The long one is on a step. */
const SHORT = 292;
const LONG = 30 / DEGREES;

/**
 * Three arms, one for each accent, that wind in to a point, with two clock hands cut out of them, from
 * one line of the spiral out to another. It tells no time. The long
 * hand comes round to the pointer and stays, and the short one follows at a twelfth of the pace.
 */
export function Spiral({ className }: { className?: string }) {
  const [towards, setTowards] = useState(LONG);
  const [at, setAt] = useState(LONG);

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
    handPath({ angle: SHORT + ((at - LONG) * DEGREES) / 12, to: 48, tip: 14 }),
    handPath({ angle: at * DEGREES, to: 68, tip: 10.5 }),
  ];
  return (
    <div aria-hidden="true" className={cn('aspect-square touch-pan-y', className)} onPointerMove={point} onPointerDown={point}>
      <svg viewBox="-100 -100 200 200" className="size-full overflow-visible" strokeLinejoin="round">
        <g className="midnight:stroke-surface-base midnight:stroke-[4px] sketch:stroke-content-primary sketch:stroke-[1.75px]">
          {ARM.map((path, arm) => <path key={path} d={path} vectorEffect="non-scaling-stroke" className={FILL[arm]} />)}
          {hands.map((path, hand) => <path key={hand === 0 ? 'short' : 'long'} d={path} vectorEffect="non-scaling-stroke" className="fill-surface-base" />)}
        </g>
      </svg>
    </div>
  );
}
