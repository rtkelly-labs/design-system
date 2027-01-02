'use client';

import type { HTMLAttributes, RefAttributes } from 'react';
import { MINUTE } from '../constants/time';
import { formatAge } from '../lib/formatAge';
import { recipe } from '../lib/recipe';
import { freshnessIndicator as freshnessIndicatorMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useMessages } from './LocaleProvider';

export interface FreshnessIndicatorProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** When the data was last refreshed, as epoch milliseconds. */
  updatedAt: number;
  /** The page's clock, as epoch milliseconds. A prop, never read here, so a story or a capture is deterministic. */
  now: number;
  /** How old the data may get, in milliseconds, before it reads as stale. Default `60_000`. */
  staleAfter?: number;
  /** The view refreshes on its own — a pulsing dot while the data is fresh. */
  live?: boolean;
  /** Refreshing is suspended: reads `Paused`, whatever the age. */
  paused?: boolean;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'freshnessIndicator'>;
}

/** Which of the three states an indicator is in. */
export type FreshnessState = 'fresh' | 'stale' | 'paused';

const freshness = recipe({
  slots: {
    root: 'inline-flex items-center gap-1.5 type-note tabular-nums',
    dot: 'inline-block size-2 shrink-0',
    text: '',
  },
  variants: {
    state: {
      fresh: { root: 'text-content-secondary', dot: 'bg-intent-success' },
      stale: { root: 'text-intent-warning', dot: 'bg-intent-warning' },
      paused: { root: 'text-content-muted', dot: 'bg-content-muted' },
    },
    pulse: {
      true: { dot: 'animate-ds-blink motion-reduce:animate-none' },
    },
  },
});

/**
 * How old the data on screen is: `Updated 12s ago`, `Updated 3m ago`; past
 * `staleAfter` it turns to the warning role and reads `Stale · 5m ago`,
 * and `paused` reads `Paused`. The stale words are no longer than the fresh ones, because data goes stale
 * while someone is reading, and a longer line could wrap and move the page under them.
 *
 * `now` is a prop: the indicator never reads the clock, so it re-renders when
 * the page's clock ticks and renders identically in a story. The age sits in
 * a `<time>` whose `dateTime` is the update's ISO instant.
 *
 * `live` adds a dot that blinks, in steps, while the data is fresh, holds still in the
 * warning role once stale, and greys out when paused. The blink stops under
 * `prefers-reduced-motion`. It is decoration; the words carry the state.
 */
export function FreshnessIndicator(
  { ref, updatedAt, now, staleAfter = MINUTE, live = false, paused = false, labels, className, ...props }: FreshnessIndicatorProps & RefAttributes<HTMLSpanElement>,
) {
  const messages = useMessages('freshnessIndicator', freshnessIndicatorMessages, labels);
  const age = Math.max(0, now - updatedAt);
  const state: FreshnessState = paused ? 'paused' : age > staleAfter ? 'stale' : 'fresh';
  const styles = freshness({ state, pulse: live && state === 'fresh' });
  const ago = formatAge(age, messages);
  const words = state === 'paused' ? messages.paused : state === 'stale' ? messages.stale({ age: ago }) : messages.updated({ age: ago });
  const iso = Number.isFinite(updatedAt) ? new Date(updatedAt).toISOString() : undefined;
  return (
    <span ref={ref} data-slot="freshness-indicator" data-state={state} {...props} className={styles.root({ className })}>
      {live ? <span aria-hidden="true" data-slot="freshness-indicator-dot" className={styles.dot()} /> : null}
      <time dateTime={iso} className={styles.text()}>
        {words}
      </time>
    </span>
  );
}
