import { forwardRef } from 'react';
import type { ReactNode, HTMLAttributes, CSSProperties } from 'react';
import { cn } from '../lib/recipe';
import { DEFAULT_WEIGHT, accentVar, semanticTokens } from '../lib/theme';
import type { AccentToken, Weight } from '../lib/theme';


/**
 * The two shapes a `Card` renders.
 *
 * `panel` is the general container — border, padding, optional accent stripe.
 * `card` is the blog/project card: a filename bar, an optional cover image and
 * a `Learn more →` footer, carrying its own width and float classes.
 */
export type CardVariant = 'panel' | 'card';

/**
 * How heavily the card is drawn. `quiet`, the default (DESIGN.md §6), is a 1px `border.default`
 * frame with no shadow: most cards on a page sit beside other boxes and should not compete with
 * the one that matters — see `docs/edge-hierarchy.md`. `strong` is the brand's 2px
 * `border.strong` box with the hard offset shadow, for **the one card that needs attention**:
 * the item waiting on you. The accent stripe is kept at either weight.
 *
 * The card writes it as `data-weight`, so a `Badge` or `Button` inside follows the card rather
 * than being set one by one. See {@link Weight}.
 */
export type CardWeight = Weight;

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Card heading. With no `variant` set, its presence is also what selects the
   * full card form over the panel form — see the note on `variant`.
   */
  title?: string;
  /**
   * The standfirst under the title — one or two sentences saying what the card
   * is about. Longer body copy belongs in `children`, which is not constrained
   * to a paragraph.
   */
  description?: string;
  /**
   * A cover image above the card's text. Mutually exclusive with `asciiArt` in
   * practice rather than in types: both occupy the same slot, and a card given
   * both shows the image.
   */
  imgSrc?: string;
  /**
   * Turns the card into a link to here, rendered as a trailing affordance
   * rather than by wrapping the whole card — so the title stays selectable and
   * nested controls keep their own click targets.
   */
  href?: string;
  /**
   * Monospace art rendered in place of an image. The reason the mono face is
   * latin-only by deliberate choice: box-drawing characters must land on the
   * same advance width or the art shears.
   */
  asciiArt?: string;
  /**
   * Shown in the card's header strip as a file name would be in an editor
   * tab. A label for the card's provenance, not a download.
   */
  filename?: string;
  /**
   * The card's body. Whatever `title` and `description` cannot say — a list, a
   * chart, controls. With no `title` and no `variant`, supplying this is what
   * selects the panel form; see the note on `variant`.
   */
  children?: ReactNode;
  /**
   * Merged into the recipe's classes. For placement and span — a grid cell, a
   * width — rather than for restyling the surface.
   */
  className?: string;
  /** Semantic accent for the left border highlight. */
  accent?: AccentToken;
  /** Badge text shown in the card header */
  badge?: string;
  /**
   * Render the plain panel.
   *
   * @deprecated Use `variant="panel"`. This is kept because it is what existing
   * call sites pass, and `variant` takes precedence over it.
   */
  panel?: boolean;
  /**
   * Which of the component's two forms to render.
   *
   * Setting it is the whole point: with `variant` omitted the form is
   * *inferred* — panel when there is no `title`, full card otherwise — so a
   * panel that later gains a title silently becomes a floated blog card with a
   * filename bar. Nothing in the diff that adds the title says so.
   *
   * Omitting it keeps that inference exactly as it was, for the call sites that
   * already rely on it. New code should say which form it wants.
   */
  variant?: CardVariant;
  /**
   * `quiet` by default: a 1px `border.default` frame, no shadow. `strong` is the attention card —
   * the 2px `border.strong` frame and the hard offset shadow, and the atoms inside drawn strong.
   */
  weight?: CardWeight;
}

/**
 * A bordered container, in two forms.
 *
 * **`variant="panel"`** is the general one: border, 1.5rem of padding, an
 * optional accent stripe down the left edge, and whatever you put in it. Reach
 * for this unless you specifically want the other.
 *
 * **`variant="card"`** is the blog/project card — a filename bar across the top
 * reading `some_title.md`, an optional cover image, then title, description and
 * a `Learn more →` link. It is opinionated on purpose and carries its own
 * width and float classes, so it belongs in a card grid rather than as a
 * general-purpose box.
 *
 * **Say which one you want.** With `variant` omitted the form is inferred from
 * whether a `title` is present, which means adding a title to a panel silently
 * turns it into a floated blog card. The inference is kept for the call sites
 * that predate `variant`; new code should not rely on it.
 *
 * The accent is a *stripe*, not a fill: `accent` thickens the left border to
 * 4px and colours it. That is the whole colour budget of the component, which
 * is why a card conveys category rather than status.
 *
 * ```tsx
 * <Card variant="panel" accent="info" badge="Draft">
 *   <p>Anything.</p>
 * </Card>
 *
 * <Card variant="card" title="Where a theme stops applying" href="/posts/theme" />
 * ```
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card({
  title,
  description,
  imgSrc,
  href,
  asciiArt,
  filename,
  children,
  className = '',
  accent,
  badge,
  panel = false,
  variant,
  weight = DEFAULT_WEIGHT,
  style,
  ...props
}, ref) {
  const accentColor = accent ? accentVar(accent) : undefined;

  /**
   * An explicit `variant` decides; otherwise fall back to the historical
   * inference, unchanged, so nothing that renders today renders differently.
   *
   * Written as one resolved value rather than left inline in the branch below,
   * because the inference is the part worth being able to point at — and worth
   * being able to delete in one place when it goes in a major.
   */
  const form: CardVariant = variant ?? (panel || (!title && children) ? 'panel' : 'card');

  const strong = weight === 'strong';
  // The card declares its own weight, so its own frame is chosen from the prop rather than by
  // the `strong:` variant; the atoms inside read the declaration.
  const rule = strong ? `2px solid ${semanticTokens.border.strong}` : `1px solid ${semanticTokens.border.default}`;
  const width = strong ? '2px' : '1px';
  const edge = strong ? semanticTokens.border.strong : semanticTokens.border.default;
  // Four-value longhands rather than `border` plus a `borderLeft*` override: React updates only
  // the properties that changed, so a weight change rewriting the `border` shorthand would reset
  // the accent stripe's left edge.
  const baseCardStyle: CSSProperties = {
    backgroundColor: semanticTokens.surface.base,
    color: semanticTokens.text.primary,
    borderStyle: 'solid',
    borderWidth: `${width} ${width} ${width} ${accentColor ? '4px' : width}`,
    borderColor: `${edge} ${edge} ${edge} ${accentColor ?? edge}`,
    ...(strong ? { boxShadow: `var(--ds-elev-md) ${semanticTokens.shadowColor}` } : {}),
    transition: 'transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease',
    ...style,
  };

  // The padding gives back what a heavier frame takes, so a card keeps its size and its text keeps
  // its place when a status changes the weight or the accent. `space` is measured from a 1px edge.
  const inset = (space: string, edgeWidth = width) => `calc(${space} + 1px - ${edgeWidth})`;
  const insetLeft = (space: string) => inset(space, accentColor ? '4px' : width);

  // Simple panel mode: no filename header, no width constraints
  if (form === 'panel') {
    return (
      <div data-slot="card"
        data-weight={weight}
        data-framed=""
        ref={ref}
        className={cn(className)}
        style={{ ...baseCardStyle, padding: `${inset('1.5rem')} ${inset('1.5rem')} ${inset('1.5rem')} ${insetLeft('1.5rem')}` }}
        {...props}
      >
        {badge && (
          <span
            style={{
              display: 'inline-block',
              padding: '0.15rem 0.5rem',
              fontSize: 'var(--ds-type-caption)',
              fontFamily: semanticTokens.font.body,
              fontWeight: 700,
              color: 'var(--ds-text-inverse)',
              backgroundColor: accentColor ?? semanticTokens.accent.tertiary,
              marginBottom: '0.75rem',
            }}
          >
            {badge}
          </span>
        )}
        {title && (
          <h3
            style={{
              fontFamily: semanticTokens.font.display,
              fontSize: '1.1rem',
              fontWeight: 800,
              color: accentColor || semanticTokens.text.primary,
              marginBottom: '0.75rem',
            }}
          >
            {title}
          </h3>
        )}
        {description && (
          <p style={{ fontFamily: semanticTokens.font.body, fontSize: '0.875rem', color: semanticTokens.text.primary, opacity: 0.9, lineHeight: 1.6 }}>
            {description}
          </p>
        )}
        {children}
      </div>
    );
  }

  // Full card mode with filename header bar (blog/project card style)
  const computedFilename = filename || (title ? `${title.toLowerCase().replace(/\s+/g, '_')}.md` : 'card.md');

  return (
    <div data-slot="card" data-weight={weight} ref={ref} className={cn('p-4 md:w-1/2', className)} style={{ maxWidth: '544px' }} {...props}>
      <div
        data-framed=""
        style={{
          height: '100%',
          ...baseCardStyle,
        }}
      >
        <div
          style={{
            borderBottom: rule,
            padding: `${inset('0.5rem')} ${inset('1rem')} ${inset('0.5rem')} ${insetLeft('1rem')}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: semanticTokens.surface.base,
          }}
        >
          <span
            style={{
              fontFamily: semanticTokens.font.mono,
              fontSize: '0.85rem',
              color: semanticTokens.accent.secondary,
              fontWeight: 700,
              // A file name is one unbreakable token: in a narrow card it must wrap inside the
              // header strip, not run out past the card border.
              minWidth: 0,
              overflowWrap: 'anywhere',
            }}
          >
            {computedFilename}
          </span>
          {asciiArt && (
            <pre style={{ fontSize: 'var(--ds-type-caption)', color: semanticTokens.accent.primary, lineHeight: 1 }}>
              {asciiArt}
            </pre>
          )}
        </div>

        {imgSrc && (
          <div style={{ borderBottom: rule }}>
            {href ? (
              <a href={href} aria-label={`Link to ${title || 'card'}`}>
                <img
                  alt={title || 'Card Image'}
                  src={imgSrc}
                  style={{ objectFit: 'cover', objectPosition: 'center', width: '100%', maxHeight: '192px' }}
                />
              </a>
            ) : (
              <img
                alt={title || 'Card Image'}
                src={imgSrc}
                style={{ objectFit: 'cover', objectPosition: 'center', width: '100%', maxHeight: '192px' }}
              />
            )}
          </div>
        )}

        <div style={{ padding: `${imgSrc ? inset('1.5rem') : '1.5rem'} ${inset('1.5rem')} ${inset('1.5rem')} ${insetLeft('1.5rem')}` }}>
          {title && (
            <h2
              style={{
                marginBottom: '0.75rem',
                fontSize: '1.5rem',
                fontFamily: semanticTokens.font.display,
                fontWeight: 700,
                lineHeight: 1.3,
                letterSpacing: '-0.01em',
                color: semanticTokens.text.primary,
              }}
            >
              {href ? (
                <a href={href} aria-label={`Link to ${title}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                  {title}
                </a>
              ) : (
                title
              )}
            </h2>
          )}
          {description && (
            <p style={{ marginBottom: '0.75rem', fontFamily: semanticTokens.font.body, fontSize: '0.9rem', color: semanticTokens.text.primary, opacity: 0.7, lineHeight: 1.6 }}>
              {description}
            </p>
          )}
          {children}
          {href && (
            <a
              href={href}
              style={{
                fontFamily: semanticTokens.font.body,
                fontWeight: 700,
                color: semanticTokens.accent.primary,
                textDecoration: 'none',
                display: 'inline-block',
                transition: 'transform 0.15s ease',
              }}
              aria-label={`Link to ${title || 'details'}`}
            >
              Learn more &rarr;
            </a>
          )}
        </div>
      </div>
    </div>
  );
});
