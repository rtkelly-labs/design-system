'use client';

import { useEffect, useRef } from 'react';
import { Button, CloseIcon, cn } from '@rtkelly-labs/design-system';
import { APPS } from './data';
import type { Spread } from './windows';

export interface OverviewProps {
  spread: readonly Spread[];
  /** The window in front, which has focus first: Enter goes back to it. */
  frontId?: string;
  onPick: (id: string) => void;
  /** Where the windows have no close button of their own. */
  onClose?: (id: string) => void;
  onLeave: () => void;
}

/** A control over each window while all of them are in view. The windows themselves are the real ones, made small by `Window`. */
export function Overview({ spread, frontId, onPick, onClose, onLeave }: OverviewProps) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onLeave();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onLeave]);
  return (
    <ul aria-label="All windows" className="absolute inset-0 z-top m-0 list-none p-0">
      {spread.map(({ id, frame }, index) => {
        const { name } = APPS.find((app) => app.id === id)!;
        return (
          <li key={id} className="absolute" style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}>
            <button
              ref={id === frontId || (!frontId && index === 0) ? first : undefined}
              type="button"
              onClick={() => onPick(id)}
              className="absolute inset-0 cursor-pointer border-0 bg-transparent hover:outline-3 hover:outline-offset-4 hover:outline-accent-primary"
            >
              <span className={cn('absolute inset-x-0 top-full mt-2 truncate font-display text-base font-bold text-content-primary', onClose && 'pr-8 text-left')}>
                {name}
              </span>
            </button>
            {onClose && (
              <Button size="icon-xs" variant="quiet" aria-label={`Close ${name}`} onClick={() => onClose(id)} className="absolute top-full right-0 mt-1">
                <CloseIcon size="sm" />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
