import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import type { Polarity } from '../theme/levels';
import { cn } from '../lib/recipe';

/**
 * How the rule is drawn. `rule` is a line: ruled on `midnight`, a pencil dash on `sketch`.
 * `terminal` and `pencil` are the same two in characters, for a page that is about a terminal.
 */
export type DividerVariant = 'rule' | 'terminal' | 'pencil';

/**
 * The mark each polarity draws, in characters.
 *
 * A `Record<Polarity, …>` rather than a conditional, for the same reason the
 * rest of the ladder is: a third polarity would be a compile error here rather
 * than a silent fallthrough.
 */
export const DIVIDER_PATTERNS: Readonly<Record<Polarity, string>> = {
  dark: '//====================================================//',
  light: '· ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ·',
};

/**
 * The same marks, as a start cap, a repeating fill and an end cap, so a rule can run the full
 * width of its container instead of stopping where a fixed string happens to end.
 *
 * `step` is the fill unit's length in characters and `caps` the two caps' total; both feed the
 * width calculation below, so a mark changed here must change its numbers with it.
 */
export const DIVIDER_MARKS: Readonly<Record<Polarity, { start: string; fill: string; end: string }>> = {
  dark: { start: '//', fill: '=', end: '//' },
  light: { start: '·', fill: ' ─', end: ' ·' },
};

/**
 * The fill's width: the container less the caps, rounded **down to a whole fill unit**, so the
 * last glyph is never cut in half and the end cap sits flush against the fill. One character's
 * advance is `1ch` plus the `0.2em` tracking. CSS `round()` does the arithmetic with no script, so
 * the rule also fills a static `ds-report` page; a browser without `round()` drops the width and
 * the fill is simply clipped, which is how every divider behaved before.
 *
 * Written out per polarity, not built from the numbers: Tailwind reads class names from source
 * text, and a template literal emits no CSS.
 */
const FILL_WIDTH: Readonly<Record<Polarity, string>> = {
  dark: '[width:round(down,calc(100%_-_4*(1ch_+_0.2em)),calc(1ch_+_0.2em))]',
  light: '[width:round(down,calc(100%_-_3*(1ch_+_0.2em)),calc(2*(1ch_+_0.2em)))]',
};

/** Enough fill for a 4K-wide container; the width above trims it to the container. */
const FILL_REPEAT = 400;

const VARIANT_POLARITY: Readonly<Record<Exclude<DividerVariant, 'rule'>, Polarity>> = {
  terminal: 'dark',
  pencil: 'light',
};

export interface DividerProps extends HTMLAttributes<HTMLDivElement> {
  /** How the rule is drawn. A line by default. */
  variant?: DividerVariant;
  /** An explicit mark, overriding the variant. */
  pattern?: string;
}

/**
 * A rule between two parts of a page. It is decoration: it says nothing to a screen reader, and
 * the headings either side carry the structure.
 */
export const Divider = forwardRef<HTMLDivElement, DividerProps>(function Divider(
  { variant = 'rule', pattern, className = '', ...props },
  ref,
) {
  if (variant === 'rule' && pattern == null) {
    return (
      <div
        ref={ref}
        {...props}
        data-slot="divider"
        className={cn('my-6 border-t border-edge-default sketch:border-dashed', className)}
        aria-hidden="true"
      />
    );
  }

  // The fill is sized in whole characters, so a space has to be exactly one wide.
  const base = 'font-mono text-accent-primary tracking-[0.2em] [word-spacing:0] select-none my-6 overflow-hidden whitespace-nowrap';

  // An explicit pattern is drawn as given and clipped, as it always was.
  if (pattern != null) {
    return (
      <div ref={ref} {...props} data-slot="divider" className={cn(base, className)} aria-hidden="true">
        {pattern}
      </div>
    );
  }

  // Clipped, not truncated: an ellipsis on a rule reads as a broken string. The mark is
  // decoration, so `aria-hidden` keeps it out of the accessibility tree.
  const polarity = VARIANT_POLARITY[variant as Exclude<DividerVariant, 'rule'>];
  const mark = DIVIDER_MARKS[polarity];
  return (
    <div ref={ref} {...props} data-slot="divider" className={cn(base, 'flex', className)} aria-hidden="true">
      <span className="shrink-0">{mark.start}</span>
      <span data-slot="divider-fill" className={cn('min-w-0 overflow-hidden', FILL_WIDTH[polarity])}>
        {mark.fill.repeat(FILL_REPEAT)}
      </span>
      <span className="shrink-0">{mark.end}</span>
    </div>
  );
});
