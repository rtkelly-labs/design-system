'use client';

import { useCallback, useRef, useSyncExternalStore } from 'react';
import type { PointerEvent } from 'react';
import { Button, cn } from '@rtkelly-labs/design-system';
import { Clock, RingMark } from './Clock';
import { OPENS, scrollAt, timeAt } from './dial';
import { spoken, talkId, TALKS } from './talks';

/**
 * Where each hour begins on the page. A talk begins when it reaches the line that a link to it
 * scrolls it to, so choosing an hour always leaves the minute hand on twelve.
 */
function stopsOf(list: HTMLOListElement): number[] {
  const pixels = (length: string) => Number.parseFloat(length) || 0;
  const line = pixels(getComputedStyle(list.children[0]!).scrollMarginTop) + pixels(getComputedStyle(document.documentElement).scrollPaddingTop);
  const from = window.scrollY - line;
  return [0, ...Array.from(list.children, (talk) => from + talk.getBoundingClientRect().top), from + list.getBoundingClientRect().bottom];
}

function onPageMove(tell: () => void): () => void {
  window.addEventListener('scroll', tell, { passive: true });
  window.addEventListener('resize', tell);
  return () => {
    window.removeEventListener('scroll', tell);
    window.removeEventListener('resize', tell);
  };
}

/** The angle of the pointer round the middle of the clock, in degrees. */
function angleOf(event: PointerEvent<HTMLDivElement>): number {
  const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
  return (Math.atan2(event.clientY - top - height / 2, event.clientX - left - width / 2) * 180) / Math.PI;
}

/**
 * The day, from doors to the last talk, beside a clock that keeps the page's time. Scrolling winds the
 * hands. They can be turned too, which moves the page.
 */
export function Day() {
  const list = useRef<HTMLOListElement>(null);
  const turning = useRef<{ angle: number; minutes: number } | null>(null);
  const read = useCallback(() => (list.current ? timeAt(window.scrollY, stopsOf(list.current)) : OPENS * 60), []);
  const minutes = useSyncExternalStore(onPageMove, read, () => OPENS * 60);
  const now = Math.floor(minutes / 60);

  const take = (event: PointerEvent<HTMLDivElement>) => {
    // A finger on the clock scrolls the page as it does anywhere else, and the numerals are links.
    if (event.pointerType === 'touch' || event.button !== 0 || (event.target as Element).closest('a')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    turning.current = { angle: angleOf(event), minutes };
  };
  const turn = (event: PointerEvent<HTMLDivElement>) => {
    if (!turning.current || !list.current) return;
    const angle = angleOf(event);
    const by = ((angle - turning.current.angle + 540) % 360) - 180;
    // Thirty degrees is an hour, as it is for the hour hand.
    turning.current = { angle, minutes: Math.min(18 * 60, Math.max(OPENS * 60, turning.current.minutes + by * 2)) };
    window.scrollTo({ top: scrollAt(turning.current.minutes, stopsOf(list.current)), behavior: 'instant' });
  };
  const drop = () => { turning.current = null; };

  return (
    <div className="grid px-4 [--clock:min(76vw,44svh)] sm:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr] lg:gap-x-[5vw] lg:px-14 lg:[--clock:min(47vw,calc(100svh-9rem),58rem)]">
      <div className="py-10 lg:flex lg:min-h-[calc(100svh-5rem)] lg:flex-col lg:justify-center">
        <h1 className="m-0 font-display text-[clamp(3rem,7.4vw,9rem)] leading-[0.92] font-bold tracking-[-0.02em] text-balance">Nine talks, one day</h1>
        <p className="mt-6 mb-0 text-xl leading-snug">14 May 2027, Corn Exchange</p>
        <div className="mt-6"><Button href="#tickets" variant="primary" weight="strong" size="lg">Get a ticket</Button></div>
      </div>

      {/* It hangs from the top of the window, by a rod as long as there is room for. */}
      <div className="sticky top-0 z-10 -mx-4 flex flex-col items-center bg-surface-base pb-6 sm:-mx-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:h-[calc(100svh-4rem)] lg:pb-14">
        <div aria-hidden="true" className="flex min-h-5 w-[calc(var(--clock)*0.075)] flex-1 justify-between lg:min-h-8">
          <span className="w-1/4 bg-content-primary" />
          <span className="w-1/4 bg-content-primary" />
        </div>
        <div className="cursor-grab active:cursor-grabbing" onPointerDown={take} onPointerMove={turn} onPointerUp={drop} onPointerCancel={drop}>
          <Clock minutes={minutes} className="-mt-px w-(--clock)" />
        </div>
      </div>

      <ol aria-label="Talks" className="m-0 list-none p-0" ref={list}>
        {TALKS.map(({ hour, title, speaker }, ring) => (
          <li
            key={hour}
            id={talkId(hour)}
            className={cn('min-h-[44svh] scroll-mt-[calc(var(--clock)+5rem)] pt-4 lg:min-h-[72svh] lg:scroll-mt-[34svh]', hour === now ? 'text-content-primary' : 'text-content-secondary')}
          >
            <p className="m-0 flex items-center gap-4 font-display text-2xl font-bold lg:text-4xl">
              <RingMark ring={ring} className="size-10 lg:size-14" />
              {spoken(hour)}
            </p>
            <h2 className="mt-3 mb-0 font-display text-4xl leading-none font-bold tracking-tight text-balance lg:mt-5 lg:text-[clamp(3rem,4.6vw,6rem)]">{title}</h2>
            <p className="mt-3 mb-0 text-lg lg:mt-5 lg:text-xl">{speaker}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
