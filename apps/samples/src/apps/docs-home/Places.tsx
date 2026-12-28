'use client';

import { useEffect, useRef } from 'react';
import { cn, LEVELS, useTheme } from '@rtkelly-labs/design-system';
import { accentsOf, clearBoxes, penOn } from '../drawing';
import type { Box } from '../drawing';
import { drawField, planField, stepField } from './field';
import type { Field } from './field';
import { PLACES } from './places';

/** One step of the turn, in milliseconds. */
const STEP = 100;
/** Steps for a turn to cross the page. */
const CROSSING = 7;

const SIDE = ['justify-self-start', 'justify-self-center', 'justify-self-end'];

/**
 * The docs' index at poster size: three links, and a field of marks that says which is which.
 * Point at a link, or move the focus to it, and the whole field turns to face it.
 */
export function Places() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const choose = useRef<(place: number | null) => void>(() => {});
  /** The link under the pointer and the one with the focus. They come and go on their own. */
  const at = useRef<{ pointer: number | null; focus: number | null }>({ pointer: null, focus: null });
  const { level } = useTheme();
  const point = (by: 'pointer' | 'focus', place: number | null) => {
    at.current[by] = place;
    choose.current(at.current.pointer ?? at.current.focus);
  };

  useEffect(() => {
    const box = root.current;
    const plate = canvas.current;
    if (!box || !plate) return;
    let places: Box[] = [];
    let field: Field = { marks: [], size: 0 };
    let chosen: number | null = null;
    let timer = 0;

    const draw = () => {
      const pen = penOn(plate, box.clientWidth, box.clientHeight);
      if (pen) drawField(pen, field, accentsOf(level), LEVELS[level].border.subtle);
    };
    const settle = () => {
      while (stepField(field, places, chosen, Infinity));
    };
    const lay = () => {
      window.clearTimeout(timer);
      const from = box.getBoundingClientRect();
      places = [...box.querySelectorAll('a')].map((link) => {
        const { x, y, width, height } = link.getBoundingClientRect();
        return { x: x - from.x, y: y - from.y, width, height };
      });
      field = planField(box.clientWidth, box.clientHeight, places, clearBoxes(box));
      settle();
      draw();
    };
    choose.current = (place) => {
      if (place === chosen) return;
      chosen = place;
      window.clearTimeout(timer);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        settle();
        draw();
        return;
      }
      let reach = 0;
      const step = () => {
        reach += Math.max(box.clientWidth, box.clientHeight) / CROSSING;
        const turning = stepField(field, places, chosen, reach);
        draw();
        if (turning) timer = window.setTimeout(step, STEP);
      };
      step();
    };

    const sized = new ResizeObserver(lay);
    sized.observe(box);
    let live = true;
    void document.fonts.ready.then(() => {
      if (live) lay();
    });
    return () => {
      live = false;
      choose.current = () => {};
      window.clearTimeout(timer);
      sized.disconnect();
    };
  }, [level]);

  return (
    <nav
      ref={root}
      aria-label="Places"
      className="relative isolate grid min-h-[clamp(36rem,calc(100svh-8rem),52rem)] content-evenly gap-8 overflow-hidden px-4 py-8 sm:px-8 lg:px-14"
    >
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full" />
      {PLACES.map(({ id, title, lede, ink }, place) => (
        <a
          key={id}
          href={`#${id}`}
          onPointerEnter={() => point('pointer', place)}
          onPointerLeave={() => point('pointer', null)}
          onFocus={() => point('focus', place)}
          onBlur={() => point('focus', null)}
          className={cn('grid justify-items-start gap-3 text-content-primary no-underline sm:gap-4', SIDE[place])}
        >
          <span data-clear="" className={cn('font-display text-[clamp(3rem,8.6vw,8rem)] leading-[0.92] font-bold tracking-[-0.03em]', ink)}>{title}</span>
          <span className="max-w-[20em] text-lg leading-snug"><span data-clear="">{lede}</span></span>
        </a>
      ))}
    </nav>
  );
}
