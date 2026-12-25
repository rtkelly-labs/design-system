import type { ReactNode } from 'react';
import { cn } from '@rtkelly-labs/design-system';

/** Lines from a vanishing point above the frame, and rows that open up as they come nearer. */
const RAYS = Array.from({ length: 41 }, (_, i) => i - 20);
const ROWS = Array.from({ length: 5 }, (_, i) => 6 + 154 * ((i + 1) / 6) ** 1.7);

function Sun({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 400" className={className} fill="none">
      <defs>
        <pattern id="horizon-hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V14" className="stroke-accent-primary" strokeWidth="5" />
        </pattern>
      </defs>
      <circle cx="260" cy="260" r="254" fill="url(#horizon-hatch)" className="stroke-accent-primary" strokeWidth="8" />
    </svg>
  );
}

/**
 * The blog's sun and grid, with the page's title standing on the horizon and
 * whatever is said about it on the ground below.
 *
 * It is a drawing in the theme's own colours, hatched and hard edged, so it is
 * a screen in Midnight and a pencil drawing in Sketch without a glow in either.
 * The top left stays empty: that is where the shell's control sits.
 */
export function Horizon({ title, children, sun }: { title: ReactNode; children: ReactNode; sun?: string }) {
  return (
    <header>
      <div className="relative isolate overflow-hidden border-b-4 border-edge-strong px-6 pt-16 lg:px-24 lg:pt-28">
        <Sun className={cn('absolute bottom-0 -z-10', sun)} />
        {title}
      </div>
      <div className="relative isolate overflow-hidden border-b-2 border-edge-strong px-6 py-6 lg:px-24 lg:py-8">
        <svg aria-hidden="true" viewBox="0 0 1600 160" preserveAspectRatio="none" className="absolute inset-0 -z-10 size-full stroke-edge-default" fill="none">
          {RAYS.map((n) => <path key={n} d={`M${1240 + n * 90} 0L${1240 + n * 270} 160`} vectorEffect="non-scaling-stroke" />)}
          {ROWS.map((y) => <path key={y} d={`M0 ${y}H1600`} vectorEffect="non-scaling-stroke" />)}
        </svg>
        <div className="inline-block border-2 border-edge-strong bg-surface-base px-3 py-1">{children}</div>
      </div>
    </header>
  );
}
