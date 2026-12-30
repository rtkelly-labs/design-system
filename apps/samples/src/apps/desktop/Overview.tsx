'use client';

import { useEffect, useRef } from 'react';
import { APPS } from './data';
import type { Spread } from './windows';

export interface OverviewProps {
  spread: readonly Spread[];
  /** The window in front, which has focus first: Enter goes back to it. */
  frontId?: string;
  onPick: (id: string) => void;
  onLeave: () => void;
}

/** A control over each window while all of them are in view. The windows themselves are the real ones, made small by `Window`. */
export function Overview({ spread, frontId, onPick, onLeave }: OverviewProps) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onLeave();
    window.addEventListener('keydown', onKeyDown);
    // Measured for the desktop as it was.
    window.addEventListener('resize', onLeave);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onLeave);
    };
  }, [onLeave]);
  return (
    <ul aria-label="All windows" className="absolute inset-0 z-top m-0 list-none p-0">
      {spread.map(({ id, frame }, index) => (
        <li key={id}>
          <button
            ref={id === frontId || (!frontId && index === 0) ? first : undefined}
            type="button"
            onClick={() => onPick(id)}
            style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
            className="absolute cursor-pointer border-0 bg-transparent hover:outline-3 hover:outline-offset-4 hover:outline-accent-primary"
          >
            <span className="absolute inset-x-0 top-full mt-2 truncate font-display text-base font-bold text-content-primary">
              {APPS.find((app) => app.id === id)!.name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
