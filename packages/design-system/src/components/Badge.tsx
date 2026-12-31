import type { RefAttributes } from 'react';
import type React from 'react';
import { accentVar } from '../lib/theme';
import type { AccentToken } from '../lib/theme';
import { cn } from '../lib/recipe';
import { shapeClass } from '../lib/shape';
import { STATUS_FILL, filledIntent, isIntent } from '../lib/statusFill';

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
  /**
   * Whether the badge gives a state, which is drawn in capitals (DESIGN.md §1). Left out, it is
   * one when `accent` is an intent, because an intent says how something is and an emphasis does
   * not. Write the word in sentence case either way.
   */
  status?: boolean;
}

/**
 * A short, inline status marker — a state, a count or a category.
 *
 * It states what something *is*, and nothing about it is interactive: no
 * click, no focus, no keyboard affordance. A badge that needs to be pressed is
 * a `Button`, and one that needs to be removed is a `Tag`.
 *
 * The accent carries the meaning, so choose it by role rather than by colour —
 * `intent.danger` for a failure, `quiet` for a neutral count. On `slate`
 * that is pink and grey; on another level it is whatever those roles resolve
 * to, and the badge stays correct because it never names a hue.
 *
 * `warning` and `danger` are drawn as a filled mark — the word on a
 * `statusGround` — at every weight, so neither reads as lesser (DESIGN.md §6).
 * The other accents are an ink.
 *
 * Quiet is the default: the frame is drawn in `border.default`. Inside a
 * strong molecule (`data-weight="strong"`, as `<Card weight="strong">` writes)
 * it is `border.strong`, and a filled mark also gains the small offset shadow.
 * The box does not change.
 */
export function Badge(
  {
    ref,
    children,
    accent = 'primary',
    status = isIntent(accent),
    /** Merged into the root's classes. */
    className = '',
    style,
    ...props
  }: BadgeProps & RefAttributes<HTMLSpanElement>,
) {
  const filled = filledIntent(accent);
  return (
    <span data-slot="badge"
      data-shape="label"
      data-filled={filled ? '' : undefined}
      ref={ref}
      className={cn(
        'inline-flex items-center gap-[0.4rem] border-2 px-[0.6rem] py-[0.2rem] type-label',
        status && 'uppercase',
        filled ? STATUS_FILL[filled] : 'border-edge-default strong:border-edge-strong bg-surface-base',
        shapeClass('label'),
        className
      )}
      // `text-[length:var(--ds-type-caption)]` rather than `text-xs`: the named size ships a paired
      // line-height, and the class this replaced set font-size alone so the
      // badge inherited the article's unitless 1.5. Pinning any explicit
      // leading changes the line box. The accent is a runtime value, so it
      // stays an inline custom style rather than a build-time utility; a
      // filled mark takes its ink from the class instead.
      style={filled ? style : { color: accentVar(accent), ...style }}
      {...props}
    >
      {children}
    </span>
  );
}
