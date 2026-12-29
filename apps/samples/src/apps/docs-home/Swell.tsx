'use client';

import { useState } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { LETTERS, NARROW, swell, WIDE } from './squares';
import type { Field } from './squares';
import { PLACES } from './ways';

/** One map, drawn as a grid whose cell is 1em. */
function Places({ field, className }: { field: Field; className: string }) {
  // The pointer and the focus come and go on their own.
  const [pointer, setPointer] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  return (
    <nav
      aria-label="Places"
      style={{ gridTemplateAreas: field.areas }}
      className={cn('grid auto-cols-[1em] auto-rows-[1em] justify-end overflow-hidden text-(length:--cell)', className)}
    >
      <svg viewBox={`0 0 ${field.columns} ${field.rows}`} aria-hidden="true" className="col-span-full row-span-full size-full sketch:stroke-content-primary sketch:stroke-[1.75px]">
        {field.squares.map(({ x, y, far }) => {
          const { place, size, travel } = swell(far, pointer ?? focus);
          return (
            <rect
              key={`${x} ${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              vectorEffect="non-scaling-stroke"
              style={{ scale: size, transitionDelay: `${Math.round(travel * 40)}ms` }}
              className={cn('origin-center [transform-box:fill-box] [transition:scale_320ms_steps(4),fill_0s] motion-reduce:transition-none', PLACES[place]!.square)}
            />
          );
        })}
      </svg>
      {PLACES.map(({ id, title, block }, place) => (
        <a
          key={id}
          href={`#${id}`}
          onPointerEnter={() => setPointer(place)}
          onPointerLeave={() => setPointer(null)}
          onFocus={() => setFocus(place)}
          onBlur={() => setFocus(null)}
          style={{ gridArea: LETTERS[place] }}
          className={cn(
            'relative m-[0.036em] flex items-end p-[0.21em] font-display text-[0.84em] leading-none font-bold tracking-[-0.025em] no-underline',
            'sketch:outline-[1.75px] sketch:outline-content-primary [--ds-focus-color:currentColor] [--ds-focus-offset:-8px] [--ds-focus-width:4px]',
            block,
          )}
        >
          {title}
        </a>
      ))}
    </nav>
  );
}

/**
 * The page's index: three links in a grid of squares that grow towards them. Point at a link, or
 * move the focus to it, and its colour spreads. `--cell` is the side of a cell.
 */
export function Swell() {
  return (
    <>
      <Places field={NARROW} className="sm:hidden" />
      <Places field={WIDE} className="absolute inset-0 max-sm:hidden" />
    </>
  );
}
