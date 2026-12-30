'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { cn, useOptionalA11y } from '@rtkelly-labs/design-system';
import { HILLS, MOUNTAINS, WIDTH } from './ridges';

/** Every accent at full strength, on paper too: the title is cut out of them, and needs them solid. */
const FAR = ['fill-accent-secondary', 'fill-accent-tertiary', 'fill-accent-primary', 'fill-accent-secondary'];
const NEAR = ['fill-accent-tertiary', 'fill-accent-primary', 'fill-accent-secondary'];

function Land({ height, className, children }: { height: number; className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      strokeLinejoin="round"
      className={cn('overflow-visible *:[vector-effect:non-scaling-stroke] slate:stroke-surface-base slate:stroke-2 sm:slate:stroke-4 sketch:stroke-content-primary sketch:stroke-[1.75px]', className)}
    >
      {children}
    </svg>
  );
}

export function Mountains({ className }: { className?: string }) {
  return <Land height={620} className={className}>{MOUNTAINS.map((path, at) => <path key={path} d={path} className={FAR[at]} />)}</Land>;
}

/** Milliseconds between one step of the hills and the next: they move the way a cut-out film does. */
const BEAT = 220;

/** The hills, which go by a step at a time, the nearest fastest. */
export function Hills({ paused, className }: { paused: boolean; className?: string }) {
  const [steps, setSteps] = useState(0);
  // The reader's own setting decides; with none, the system's does.
  const motion = useOptionalA11y()?.state.motion ?? 'system';
  useEffect(() => {
    if (paused || motion === 'reduced') return;
    const system = window.matchMedia('(prefers-reduced-motion: reduce)');
    const beat = setInterval(() => {
      if (motion === 'full' || !system.matches) setSteps((now) => now + 1);
    }, BEAT);
    return () => clearInterval(beat);
  }, [paused, motion]);
  return (
    <Land height={200} className={className}>
      {HILLS.map((path, at) => <path key={path} d={path} transform={`translate(${-((steps * (at + 1) * 2) % WIDTH)} 0)`} className={NEAR[at]} />)}
    </Land>
  );
}
