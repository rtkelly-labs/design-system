import { forwardRef } from 'react';
import type { ReactNode, HTMLAttributes } from 'react';
import { Badge } from './Badge';
import { accentStripeClass, accentTextClass } from '../lib/accentClasses';
import { cn, recipe } from '../lib/recipe';
import { DEFAULT_WEIGHT } from '../lib/theme';
import type { AccentToken, Weight } from '../lib/theme';
import { card as cardMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

/**
 * The two shapes a `Card` renders.
 *
 * `panel` is the general container — border, padding, optional accent stripe.
 * `card` is the blog/project card: a filename bar, an optional cover image and
 * a `Learn more →` footer, carrying its own width.
 */
export type CardVariant = 'panel' | 'card';

/**
 * How heavily the card is drawn. `quiet`, the default (DESIGN.md §6), is a 1px `border.default`
 * frame with no shadow: most cards on a page sit beside other boxes and should not compete with
 * the one that matters. `strong` is the brand's 2px
 * `border.strong` box with the hard offset shadow, for **the one card that needs attention**:
 * the item waiting on you. The accent stripe is kept at either weight.
 *
 * The card writes it as `data-weight`, so a `Badge` or `Button` inside follows the card rather
 * than being set one by one. See {@link Weight}.
 */
export type CardWeight = Weight;

interface CardBaseProps extends HTMLAttributes<HTMLDivElement> {
  /** Card heading. */
  title?: string;
  /**
   * The standfirst under the title — one or two sentences saying what the card
   * is about. Longer body copy belongs in `children`, which is not constrained
   * to a paragraph.
   */
  description?: string;
  /**
   * The card's body. Whatever `title` and `description` cannot say — a list, a
   * chart, controls.
   */
  children?: ReactNode;
  /**
   * Merged into the recipe's classes. For placement and span — a grid cell, a
   * width — rather than for restyling the surface.
   */
  className?: string;
  /** Semantic accent for the left border highlight. */
  accent?: AccentToken;
  /**
   * A mark above the title. Text is drawn as a `Badge` in the card's accent, so it is in capitals
   * when that accent is an intent; write it in sentence case. For any other `Badge`, pass one.
   */
  badge?: ReactNode;
  /**
   * `quiet` by default: a 1px `border.default` frame, no shadow. `strong` is the attention card —
   * the 2px `border.strong` frame and the hard offset shadow, and the atoms inside drawn strong.
   */
  weight?: CardWeight;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'card'>;
}

/** The general container. What only the `card` form draws is an error here, rather than ignored. */
export interface CardPanelProps extends CardBaseProps {
  /**
   * Which of the component's two forms to render. `panel` unless you say
   * `card`: what else the card is given never changes its form.
   */
  variant?: 'panel';
  /** Only with `variant="card"`. */
  imgSrc?: never;
  /** Only with `variant="card"`. */
  href?: never;
  /** Only with `variant="card"`. */
  art?: never;
  /** Only with `variant="card"`. */
  filename?: never;
}

/** The blog/project card. */
export interface CardArticleProps extends CardBaseProps {
  /** Which of the component's two forms to render. */
  variant: 'card';
  /**
   * A cover image above the card's text. Mutually exclusive with `art` in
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
  art?: string;
  /**
   * Shown in the card's header strip as a file name would be in an editor
   * tab. A label for the card's provenance, not a download.
   */
  filename?: string;
}

export type CardProps = CardPanelProps | CardArticleProps;

/**
 * The padding gives back what a heavier frame takes, so a card keeps its size and its text keeps its
 * place when a status changes the weight or the accent: 23px is 1.5rem less the strong frame's extra
 * pixel, and 21px less the stripe's three.
 */
const card = recipe({
  slots: {
    /** The box that is drawn: the root of a `panel`, and inside the root of a `card`. */
    frame: 'border border-edge-default bg-surface-base text-content-primary transition-[transform,box-shadow,border-color] duration-150 ease-[ease]',
    /** The root of a `card`, which holds its place in a row of them. */
    place: 'max-w-[544px] p-4 md:w-1/2',
    pad: 'p-6',
    bar: 'flex items-center justify-between border-b border-edge-default bg-surface-base px-4 py-2',
    cover: 'border-b border-edge-default',
  },
  variants: {
    weight: {
      quiet: {},
      strong: {
        frame: 'border-2 border-edge-strong shadow-hard-md',
        pad: 'p-[1.4375rem]',
        bar: 'border-b-2 border-edge-strong px-[0.9375rem] py-[0.4375rem]',
        cover: 'border-b-2 border-edge-strong',
      },
    },
    striped: {
      true: { frame: 'border-l-4', pad: 'pl-[1.3125rem]', bar: 'pl-[0.8125rem]' },
    },
  },
});

/**
 * A bordered container, in two forms.
 *
 * **`variant="panel"`**, the default, is the general one: border, 1.5rem of
 * padding, an optional accent stripe down the left edge, and whatever you put
 * in it.
 *
 * **`variant="card"`** is the blog/project card — a filename bar across the top
 * reading `some_title.md`, an optional cover image, then title, description and
 * a `Learn more →` link. It is opinionated on purpose and carries its own
 * width, so it belongs in a card grid rather than as a general-purpose box.
 *
 * The accent is a *stripe*, not a fill: `accent` thickens the left border to
 * 4px and colours it. That is the whole colour budget of the component, which
 * is why a card conveys category rather than status.
 *
 * ```tsx
 * <Card accent="info" badge="Draft">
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
  art,
  filename,
  children,
  className = '',
  accent,
  badge,
  variant = 'panel',
  weight = DEFAULT_WEIGHT,
  labels,
  ...props
}, ref) {
  const messages = withLabels(cardMessages, labels);
  const styles = card({ weight, striped: Boolean(accent) });
  const stripe = accent && accentStripeClass(accent);

  if (variant === 'panel') {
    return (
      <div data-slot="card"
        data-weight={weight}
        data-framed=""
        ref={ref}
        className={styles.frame({ class: [stripe, styles.pad(), className] })}
        {...props}
      >
        {badge && (
          <div className="mb-3">
            {typeof badge === 'string' ? <Badge accent={accent ?? 'tertiary'}>{badge}</Badge> : badge}
          </div>
        )}
        {title && (
          <h3 className="mb-3 type-heading-4">
            {/* On a span, not the h3: inside `Prose`, `prose-h3:` comes later in the cascade and would recolour it. */}
            <span className={accent ? accentTextClass(accent) : 'text-content-primary'}>{title}</span>
          </h3>
        )}
        {description && (
          <p className="type-body text-content-primary opacity-90 high-contrast:opacity-100">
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
    <div data-slot="card" data-weight={weight} ref={ref} className={styles.place({ class: className })} {...props}>
      <div data-framed="" className={styles.frame({ class: ['h-full', stripe] })}>
        <div className={styles.bar()}>
          {/* A file name is one unbreakable token: in a narrow card it must wrap inside the
              strip, not run out past the card's border. */}
          <span className="min-w-0 wrap-anywhere type-code type-strong text-accent-secondary">
            {computedFilename}
          </span>
          {art && (
            <pre className="type-code leading-none text-accent-primary">
              {art}
            </pre>
          )}
        </div>

        {imgSrc && (
          <div className={styles.cover()}>
            {href ? (
              <a href={href} aria-label={messages.linkTo(title)}>
                <img
                  alt={title || messages.image}
                  src={imgSrc}
                  className="max-h-[192px] w-full object-cover object-center"
                />
              </a>
            ) : (
              <img
                alt={title || messages.image}
                src={imgSrc}
                className="max-h-[192px] w-full object-cover object-center"
              />
            )}
          </div>
        )}

        <div className={styles.pad({ class: imgSrc ? undefined : 'pt-6' })}>
          {title && (
            <h2 className="mb-3 type-heading-3 text-content-primary">
              {href ? (
                <a href={href} aria-label={messages.linkTo(title)} className="text-inherit no-underline!">
                  {title}
                </a>
              ) : (
                title
              )}
            </h2>
          )}
          {description && (
            <p className="mb-3 type-body text-content-primary opacity-70 high-contrast:opacity-100">
              {description}
            </p>
          )}
          {children}
          {href && (
            <a
              href={href}
              className="inline-block type-body type-strong large-targets:py-2.5 text-accent-primary no-underline! transition-transform duration-150 ease-[ease]"
              aria-label={messages.learnMoreAbout(title)}
            >
              {`${messages.learnMore} →`}
            </a>
          )}
        </div>
      </div>
    </div>
  );
});
