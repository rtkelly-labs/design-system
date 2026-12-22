import { forwardRef } from 'react';
import type React from 'react';
import { accentVar } from '../lib/theme';
import type { AccentToken } from '../lib/theme';
import { cn } from '../lib/recipe';
import { shapeClass } from '../lib/shape';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * The label: a state, a count, a category. Short by construction: the badge
   * does not wrap, so anything long enough to need two lines is a `Tag` or
   * prose, not a badge.
   */
  children: React.ReactNode;
  /**
   * Semantic role. Accepts an `Emphasis` (`primary`…`quiet`) or an `Intent`
   * (`info`/`success`/`warning`/`danger`); the legacy palette names still
   * resolve to the same values.
   */
  accent?: AccentToken;
}

/**
 * A short, inline status marker — `STABLE`, `3 FAILING`, `DRAFT`.
 *
 * It states what something *is*, and nothing about it is interactive: no
 * click, no focus, no keyboard affordance. A badge that needs to be pressed is
 * a `Button`, and one that needs to be removed is a `Tag`.
 *
 * The accent carries the meaning, so choose it by role rather than by colour —
 * `intent.danger` for a failure, `quiet` for a neutral count. On `midnight`
 * that is pink and grey; on another level it is whatever those roles resolve
 * to, and the badge stays correct because it never names a hue.
 *
 * Inside a quiet molecule (`data-weight="quiet"`, as a quiet `Card` writes) the
 * frame is drawn in `border.default`. The box does not change.
 */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { children, accent = 'primary', className = '', style, ...props },
  ref,
) {
  return (
    <span data-slot="badge"
      data-shape="label"
      ref={ref}
      className={cn(
        'inline-flex items-center gap-[0.4rem] border-2 border-edge-strong quiet:border-edge-default bg-surface-base px-[0.6rem] py-[0.2rem] font-mono text-[0.75rem] font-bold',
        shapeClass('label'),
        className
      )}
      // `text-[0.75rem]` rather than `text-xs`: the named size ships a paired
      // line-height, and the class this replaced set font-size alone so the
      // badge inherited the article's unitless 1.5. Pinning any explicit
      // leading changes the line box. The accent is a runtime value, so it
      // stays an inline custom style rather than a build-time utility.
      style={{ color: accentVar(accent), ...style }}
      {...props}
    >
      {children}
    </span>
  );
});
