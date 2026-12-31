import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { cn } from '../lib/recipe';

/**
 * Draws a colour and names it.
 *
 * This existed as a private `Swatch` inside `SemanticTokens.stories.tsx` —
 * declared there, exported nowhere, and therefore unavailable to the two places
 * that most need it: the docs portal, which #74 notes demonstrates chrome and
 * never the package's own integration, and the blog's design sandbox.
 *
 * A design system that cannot draw its own palette outside a story file is
 * asking every consumer to reimplement the one drawing it definitely owns.
 *
 * The story version used two dozen lines of inline `style` objects, which is the
 * third idiom #47 is about and is unreachable by a consumer's `className`. This
 * is utilities throughout.
 */
export interface SwatchProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
  /**
   * The colour to draw. Any CSS colour — usually a `var(--ds-*)` read. `null`
   * where there is none: the well is a dashed outline of the same size, and
   * `name` is left to a screen reader.
   */
  value: string | null;
  /** What the colour is called. Rendered in mono beside the well. */
  name: string;
  /** Optional second line — a contrast ratio, a hex, a note. */
  detail?: string;
  /** `md` is the reference grid; `sm` suits a dense inline list. */
  size?: 'sm' | 'md';
  /** `beside` puts the name next to the well; `stacked` puts it under a well as wide as its column. */
  layout?: 'beside' | 'stacked';
}

/** One colour and what it is called. For a set of them use `SwatchGroup`. */
export const Swatch = forwardRef<HTMLDivElement, SwatchProps>(function Swatch(
  { value, name, detail, size = 'md', layout = 'beside', className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="swatch"
      className={cn('flex', layout === 'stacked' ? 'flex-col items-start gap-1' : 'items-center gap-3', className)}
      {...props}
    >
      <span
        data-slot="swatch-well"
        aria-hidden="true"
        className={cn(
          'flex-none border-2',
          value === null ? 'border-dashed border-edge-subtle' : 'border-edge-strong',
          size === 'sm' ? 'h-6 w-6' : 'h-10 w-10',
          layout === 'stacked' && 'w-full',
        )}
        style={value === null ? undefined : { backgroundColor: value }}
      />
      <span data-slot="swatch-label" className={value === null ? 'sr-only' : 'flex min-w-0 flex-col'}>
        <span className="truncate type-code text-content-secondary">{name}</span>
        {detail && <span className="truncate type-code text-content-muted">{detail}</span>}
      </span>
    </div>
  );
});

export interface SwatchGroupProps extends HTMLAttributes<HTMLElement> {
  /** The group's name, as its heading. */
  title: string;
  /** Name → colour. Insertion order is preserved, so declare it meaningfully. */
  entries: Record<string, string>;
  size?: SwatchProps['size'];
}

/**
 * A titled block of swatches.
 *
 * `entries` is a record rather than an array because every caller has one to
 * hand — `LEVELS[level].accent`, `semanticTokens.text`, a `palette` — and
 * turning it into an array at each call site is the kind of ceremony that gets
 * copy-pasted wrong.
 */
export const SwatchGroup = forwardRef<HTMLElement, SwatchGroupProps>(function SwatchGroup(
  { title, entries, size, className, ...props },
  ref,
) {
  return (
    <section ref={ref} data-slot="swatch-group" className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem] mb-8', className)} {...props}>
      <h3
        data-slot="swatch-group-title"
        className="mb-3 type-group text-accent-secondary"
      >
        {title}
      </h3>
      <div data-slot="swatch-group-items" className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
        {Object.entries(entries).map(([name, value]) => (
          <Swatch key={name} name={name} value={value} size={size} />
        ))}
      </div>
    </section>
  );
});
