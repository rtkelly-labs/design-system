'use client';

import { type HTMLAttributes, type ReactNode, useEffect, useRef, useState, useSyncExternalStore, type RefAttributes } from 'react';
import { cn } from '../lib/recipe';
import { prefersReducedMotion, watchReducedMotion } from '../lib/reducedMotion';
import { tickerTape as tickerTapeMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { MEDIA_DEFINITIONS } from '../theme/media';
import { Button } from './Button';
import { useMessages } from './LocaleProvider';
import { NerdIcon } from './NerdIcon';

export interface TickerTapeProps extends HTMLAttributes<HTMLDivElement> {
  /** The items, shown one at a time and in this order. */
  items: ReactNode[];
  /** Names the tape, and its region for a screen reader. Default: the `title` message, `Latest`. */
  title?: string;
  /** Fixed to the top of the viewport. */
  sticky?: boolean;
  /** Docked to the right edge, e.g. a `<TelemetryGauge />`. Not drawn where the tape is under 56rem wide. */
  endAddon?: ReactNode;
  /** Start on the first item without advancing, until the reader presses play. Read once: changing it later does nothing. */
  defaultPaused?: boolean;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'tickerTape'>;
}

/** How long an item stays: long enough to read a line, and a whole multiple of the clock (`DESIGN.md` §8). */
const HOLD = 16 * MEDIA_DEFINITIONS.web.motion.considered;

/** The most squares the title has room for beside it. Past this it counts in figures. */
const MOST_SQUARES = 8;

/**
 * A line of short dispatches, one at a time. Each item is held, then replaced by the next: text is
 * swapped, never slid (`DESIGN.md` §8). The row of squares is the live mark, one square an item with
 * the current one filled, or a count where there are more than eight.
 *
 * It waits while the pointer or focus is on the item, and the reader can pause it or step through.
 * Where motion is reduced it starts paused. Every item sits in the same cell, so the tape is
 * as tall as its longest item and nothing below it shifts. One to a page.
 *
 * ```tsx
 * <TickerTape title="Latest" items={['Raft cluster is online', <a href="/r/8">v0.8.0 is out</a>]} />
 * ```
 */
export function TickerTape(
  { ref, items, title: titleProp, sticky = false, endAddon, defaultPaused = false, className, labels, ...props }: TickerTapeProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('tickerTape', tickerTapeMessages, labels);
  const title = titleProp ?? messages.title;
  const reduced = useSyncExternalStore(watchReducedMotion, prefersReducedMotion, () => false);
  // Null until the reader or the caller decides, so the motion preference decides.
  const [choice, setChoice] = useState<boolean | null>(defaultPaused ? false : null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [position, setPosition] = useState(0);
  const cell = useRef<HTMLDivElement>(null);

  const count = items.length;
  // `items` can shrink under the position.
  const current = count > 0 ? position % count : 0;
  const playing = choice ?? !reduced;
  const running = playing && !hovered && !focused && count > 1;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setPosition((current + 1) % count), HOLD);
    return () => clearTimeout(timer);
  }, [running, current, count]);

  // A focused link can go when `items` change, and Firefox and Safari fire no `blur` for that.
  useEffect(() => {
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-adjust-state-on-prop-change -- it reads the DOM, which only has the new items after the render
    if (!cell.current?.contains(document.activeElement)) setFocused(false);
  }, [items]);

  return (
    <div
      ref={ref}
      role="region"
      aria-label={title}
      data-slot="ticker-tape"
      className={cn(
        sticky ? 'fixed top-0 end-0 start-0 z-50 shadow-hard-md' : 'relative',
        '@container border-y border-edge-default bg-surface-base type-data text-content-primary',
        className,
      )}
      {...props}
    >
      {/* Narrow, the item takes a line of its own under the title and the controls. */}
      <div className="flex flex-wrap items-stretch @[40rem]:flex-nowrap">
        <div
          data-slot="ticker-tape-title"
          className="flex min-w-0 items-center gap-3 px-3 py-2 type-strong @[40rem]:shrink-0 @[40rem]:border-e @[40rem]:border-edge-default"
        >
          {title}
          {count > 1 && (
            <span data-slot="ticker-tape-position" aria-hidden="true" className="flex gap-1 type-normal text-content-secondary tabular-nums">
              {count > MOST_SQUARES ? messages.position({ current: current + 1, count }) : items.map((_, index) => (
                <span
                  key={index}
                  data-current={index === current || undefined}
                  className={cn('size-2 border', index === current ? 'border-accent-primary bg-accent-primary' : 'border-edge-default')}
                />
              ))}
            </span>
          )}
        </div>

        {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: it only holds the tape while someone reads, and the pause button does the same by keyboard and touch */}
        <div
          ref={cell}
          data-slot="ticker-tape-items"
          className="order-last grid min-w-0 basis-full items-center border-t border-edge-subtle px-3 py-2 @[40rem]:order-none @[40rem]:flex-1 @[40rem]:basis-0 @[40rem]:border-t-0"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          {items.map((item, index) => (
            <div key={index} data-slot="ticker-tape-item" className={cn('col-start-1 row-start-1 min-w-0', index !== current && 'invisible')}>
              {item}
            </div>
          ))}
        </div>

        {count > 1 && (
          <div data-slot="ticker-tape-controls" className="ms-auto flex shrink-0 items-center gap-1 px-2">
            <Button type="button" size="icon-xs" aria-label={playing ? messages.pause : messages.play} onClick={() => setChoice(!playing)}>
              <NerdIcon name={playing ? 'pause' : 'play'} size="xs" />
            </Button>
            <Button type="button" size="icon-xs" aria-label={messages.next} onClick={() => setPosition((current + 1) % count)}>
              <NerdIcon name="chevron-right" size="xs" />
            </Button>
          </div>
        )}

        {endAddon && (
          <div data-slot="ticker-tape-addon" className="hidden shrink-0 items-stretch border-s border-edge-subtle @[56rem]:flex">
            {endAddon}
          </div>
        )}
      </div>
    </div>
  );
}
