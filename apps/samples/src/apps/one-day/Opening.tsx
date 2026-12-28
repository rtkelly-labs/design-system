'use client';

import { useEffect, useState } from 'react';
import type { PointerEvent } from 'react';
import { Button, cn } from '@rtkelly-labs/design-system';
import { settled, STEPS_PER_HOUR, turnRings } from './dial';
import { RESTING, Rings } from './Rings';
import { AROUND, clock, onFace, STRANDS, TALKS } from './talks';

/** One step of the turn, in milliseconds. */
const STEP = 60;

/** What is on at a mark of the clock face. */
function whatIsOn(mark: number): { when: string; what: string; who: string } {
  const talk = TALKS.find(({ hour }) => onFace(hour) === mark);
  if (!talk) return { when: clock(mark === 8 ? 8 : mark + 12), what: AROUND[mark] ?? '', who: 'Everybody' };
  return { when: clock(talk.hour), what: talk.title, who: `${talk.speaker}, ${STRANDS[talk.strand].name}` };
}

/**
 * The first screen. Point anywhere on the rings, or at an hour, and every gap turns to that hour,
 * the inner rings first. Let go and each ring goes back to its own.
 */
export function Opening() {
  const [mark, setMark] = useState<number | null>(null);
  const [at, setAt] = useState<readonly number[]>(RESTING);

  useEffect(() => {
    const goals = mark === null ? RESTING : RESTING.map(() => mark * STEPS_PER_HOUR);
    if (settled(at, goals)) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setAt(still ? goals : turnRings(at, goals)), still ? 0 : STEP);
    return () => window.clearTimeout(timer);
  }, [at, mark]);

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - left - width / 2, event.clientY - top - height / 2];
    setMark((Math.round((Math.atan2(x, -y) / Math.PI) * 6) + 12) % 12);
  };
  const on = mark === null ? null : whatIsOn(mark);

  return (
    <div className="relative grid gap-y-10 overflow-hidden px-4 pt-10 sm:px-8 lg:min-h-[clamp(38rem,calc(100svh-8rem),54rem)] lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)] lg:items-center lg:px-14 lg:py-10">
      <div>
        <h1 className="m-0 font-display text-[clamp(3rem,7vw,7.5rem)] leading-[0.92] font-bold tracking-[-0.02em] text-balance">Nine talks, one day</h1>
        <p className="mt-6 mb-0 max-w-[26em] text-xl leading-snug">Friday 14 May 2027, at the Corn Exchange. One room, one talk an hour, and nothing to choose between.</p>
        <div className="mt-6"><Button href="#tickets" variant="primary" weight="strong" size="lg">Get a ticket</Button></div>

        <div className="mt-10 max-w-md">
          <ol aria-label="Talks by hour" className="m-0 grid list-none grid-cols-9 border-2 border-edge-strong p-0">
            {TALKS.map(({ hour, title }) => (
              <li key={hour} className="not-first:border-l not-first:border-edge-default">
                <a
                  href={`#talk-${hour}`}
                  aria-label={`${clock(hour)}, ${title}`}
                  onPointerEnter={() => setMark(onFace(hour))}
                  onPointerLeave={() => setMark(null)}
                  onFocus={() => setMark(onFace(hour))}
                  onBlur={() => setMark(null)}
                  className={cn('grid h-11 place-items-center font-bold no-underline', mark === onFace(hour) ? 'bg-content-primary text-surface-base' : 'text-content-primary')}
                >
                  {hour}
                </a>
              </li>
            ))}
          </ol>
          <div className="mt-3 min-h-20" aria-hidden="true">
            <p className="m-0 text-lg leading-snug font-bold">{on ? `${on.when}, ${on.what}` : 'Each ring is a talk, open at the hour it begins'}</p>
            <p className="mt-0.5 mb-0 text-content-secondary">{on ? on.who : 'Pick an hour to see what is on'}</p>
          </div>
        </div>
      </div>
      <div
        className="relative aspect-square w-[min(118%,38rem)] touch-pan-y justify-self-center max-lg:-mb-[30%] lg:absolute lg:top-1/2 lg:right-0 lg:w-[min(54vw,60rem)] lg:translate-x-[8%] lg:-translate-y-1/2"
        onPointerMove={point}
        onPointerDown={point}
        // A finger lifts at once, so what it chose stays. A mouse takes its choice with it.
        onPointerLeave={(event) => event.pointerType === 'mouse' && setMark(null)}
      >
        <Rings at={at} className="size-full" />
      </div>
    </div>
  );
}
