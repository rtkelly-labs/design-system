/**
 * What the blocks of a chart are filled with, so that any two can be told apart. Pure, so every set is measured in both
 * themes and for every kind of colour vision.
 */
import { type AccentToken, accentVar } from './theme';

/**
 * - `categorical`: different things. Each has a hue, and a strength that no other has, so they differ without the hue.
 * - `ordered`: steps of one thing, such as low to high. One hue, from light to strong.
 * - `emphasis`: one series in the accent and the rest in greys.
 */
export type SeriesColorStrategy = 'categorical' | 'ordered' | 'emphasis';

export interface SeriesFill {
  /** A role, and how much of it there is over the page, from 0 to 1. */
  role: string;
  share: number;
  /** Which lines are over it: 0 for none. */
  lines: number;
  /** The same while a reader colour set is on. */
  readerLines: number;
}

/** Past these, a colour comes round again with lines over it. */
const CATEGORIES = [['var(--ds-accent-primary)', 1], ['var(--ds-accent-secondary)', 0.3], ['var(--ds-text-secondary)', 0.5], ['var(--ds-accent-primary)', 0.1]] as const;
/** From light to strong, as far apart as they can be. */
const step = (i: number, count: number, from: number, to: number) => (count < 2 ? to : from + ((to - from) * i) / (count - 1));

/** A fill for each series, first to last. `accents` has the colour a caller gave one for its meaning, which it keeps. */
export function seriesFills(accents: readonly (AccentToken | undefined)[], strategy: SeriesColorStrategy, emphasised: number): SeriesFill[] {
  const count = accents.length;
  return accents.map((accent, i) => {
    if (accent) return { role: accentVar(accent), share: 1, lines: 0, readerLines: i };
    if (strategy === 'ordered') return { role: 'var(--ds-accent-primary)', share: step(i, count, 0.1, 1), lines: 0, readerLines: 0 };
    if (strategy === 'emphasis') return i === emphasised
      ? { role: 'var(--ds-accent-primary)', share: 1, lines: 0, readerLines: 0 }
      : { role: 'var(--ds-text-secondary)', share: step(i - Number(i > emphasised), count - 1, 0.5, 0.1), lines: 0, readerLines: 0 };
    const [role, share] = CATEGORIES[i % CATEGORIES.length]!;
    return { role, share, lines: Math.floor(i / CATEGORIES.length), readerLines: i };
  });
}

/** As a colour for `fill`. */
export const fillColor = ({ role, share }: SeriesFill) => (share === 1 ? role : `color-mix(in srgb, ${role} ${Math.round(share * 100)}%, var(--ds-surface-base))`);
/** What lines over it are drawn in: the page on a strong colour, and ink on a light one. */
export const lineColor = ({ share }: SeriesFill) => (share >= 0.5 ? 'var(--ds-surface-base)' : 'var(--ds-border-strong)');
