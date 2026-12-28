/** Which token a colour is, for each job a colour can have: plain data, so the rules can be tested without a browser. */

import { LEVELS, nearestColors, toHex } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';

export interface Match {
  job: string;
  /** What to write for it. */
  utility: string;
  value: string;
  distance: number;
}

/** The nearest token for each job. Two jobs can share a colour, so there is no one answer. */
export function matches(color: string, level: ThemeLevel): Match[] {
  const { surface, text, border, accent, intent } = LEVELS[level];
  // The scrim is see-through, so its own colour is on no screen.
  const { base, raised, sunken } = surface;
  const jobs: [job: string, prefix: string, colors: Readonly<Record<string, string>>][] = [
    ['Ground', 'bg-surface', { base, raised, sunken }],
    ['Text', 'text-content', text],
    ['Edge', 'border-edge', border],
    ['Accent', 'bg-accent', accent],
    ['Meaning', 'bg-intent', intent],
  ];
  return jobs.flatMap(([job, prefix, colors]) => nearestColors(color, colors, 1).map(({ name, value, distance }) => ({ job, utility: `${prefix}-${name}`, value, distance })));
}

/** A distance in words. Below 0.02 few people see a difference. */
export function closeness(distance: number): string {
  if (distance === 0) return 'The same';
  if (distance < 0.02) return 'Looks the same';
  return distance < 0.08 ? 'Close' : 'Not close';
}

/** The grounds the colour could be text on. */
export const GROUNDS = ['base', 'raised', 'sunken'] as const;

/** Enough contrast for text of any size, and for large text. */
export const reads = (ratio: number): 'Any text' | 'Large text only' | 'Not as text' => (ratio >= 4.5 ? 'Any text' : ratio >= 3 ? 'Large text only' : 'Not as text');

export const START = toHex(LEVELS.sketch.accent.primary)!;
