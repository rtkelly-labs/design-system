'use client';

import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { NARROW, planSquares, swell, WIDE } from './squares';
import type { Grid } from './squares';
import { PLACES } from './ways';

/** Milliseconds for the change to travel one cell. */
const TRAVEL = 40;

function Squares({ grid, chosen, className }: { grid: Grid; chosen: number | null; className?: string }) {
  const squares = useMemo(() => planSquares(grid), [grid]);
  const { columns, rows, spare } = grid;
  return (
    <svg
      viewBox={`${-spare} 0 ${columns + spare} ${rows}`}
      aria-hidden="true"
      style={{ width: `calc(${columns + spare} * var(--cell))` }}
      className={cn('absolute top-0 right-0 max-w-none sketch:stroke-content-primary sketch:stroke-[1.75px]', className)}
    >
      {squares.map((square) => {
        const { x, y, far } = square;
        const { place, size } = swell(square, chosen);
        return (
          <rect
            key={`${x} ${y}`}
            x={-0.5}
            y={-0.5}
            width={1}
            height={1}
            vectorEffect="non-scaling-stroke"
            style={{
              transform: `translate(${x + 0.5}px, ${y + 0.5}px) scale(${size})`,
              transitionDelay: `${Math.round((chosen === null ? Math.min(...far) : far[chosen]!) * TRAVEL)}ms`,
            }}
            className={cn('[transition-duration:320ms,0ms] [transition-property:transform,fill] ease-[steps(4)] motion-reduce:transition-none', PLACES[place]!.square)}
          />
        );
      })}
    </svg>
  );
}

/** Places a block by its distance from the right, as the spare columns are on the left. */
const at = (name: string, { columns, blocks }: Grid, place: number) => {
  const { x, y, width, height } = blocks[place]!;
  return { [`--${name}-right`]: columns - x - width, [`--${name}-top`]: y, [`--${name}-width`]: width, [`--${name}-height`]: height };
};

/**
 * The page's index: three links, each a block in a grid of squares that grow towards it. Point at
 * a link, or move the focus to it, and its colour spreads. `--cell` is the side of a cell.
 */
export function Swell({ className }: { className?: string }) {
  // The pointer and the focus come and go on their own.
  const [pointer, setPointer] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const chosen = pointer ?? focus;
  return (
    <nav aria-label="Places" className={cn('overflow-hidden', className)}>
      <Squares grid={NARROW} chosen={chosen} className="sm:hidden" />
      <Squares grid={WIDE} chosen={chosen} className="max-sm:hidden" />
      {PLACES.map(({ id, title, block }, place) => (
        <a
          key={id}
          href={`#${id}`}
          onPointerEnter={() => setPointer(place)}
          onPointerLeave={() => setPointer(null)}
          onFocus={() => setFocus(place)}
          onBlur={() => setFocus(null)}
          style={{ ...at('n', NARROW, place), ...at('w', WIDE, place) } as CSSProperties}
          className={cn(
            'absolute flex items-end p-[calc(0.18*var(--cell))] font-display text-[calc(0.84*var(--cell))] leading-none font-bold tracking-[-0.025em] no-underline',
            // The same gap round it as round the largest square.
            'm-[calc(0.03*var(--cell))] sketch:outline-[1.75px] sketch:outline-content-primary',
            '[--ds-focus-color:currentColor] [--ds-focus-offset:-8px] [--ds-focus-width:4px]',
            'top-[calc(var(--top)*var(--cell))] right-[calc(var(--right)*var(--cell))] h-[calc((var(--height)-0.06)*var(--cell))] w-[calc((var(--width)-0.06)*var(--cell))]',
            'max-sm:[--height:var(--n-height)] max-sm:[--right:var(--n-right)] max-sm:[--top:var(--n-top)] max-sm:[--width:var(--n-width)]',
            'sm:[--height:var(--w-height)] sm:[--right:var(--w-right)] sm:[--top:var(--w-top)] sm:[--width:var(--w-width)]',
            block,
          )}
        >
          {title}
        </a>
      ))}
    </nav>
  );
}
