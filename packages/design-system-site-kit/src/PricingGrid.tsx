import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { Card, CheckIcon, cn } from '@umbound/design-system';
import type { AccentToken, CardWeight } from '@umbound/design-system';
import { SectionGrid } from './SectionGrid';
import type { SectionAlign, SectionColumns } from './SectionGrid';

export interface PricingGridProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'className'> {
  /**
   * The section's heading, rendered as its `<h2>`. When present the section is
   * named by it, so it becomes a landmark a screen reader can list.
   */
  title?: ReactNode;
  /** A line under the heading — billing terms, a trial, a guarantee. */
  description?: ReactNode;
  /**
   * How many columns at desktop widths: `2`, `3` (the default) or `4`. Match
   * it to the number of tiers. Below `md` the tiers stack in one column.
   */
  columns?: SectionColumns;
  /** Where the heading block sits — `center` (the default) or `start`. */
  align?: SectionAlign;
  /** The tiers — normally `PricingTier`s. Every cell in a row stretches to the tallest. */
  children?: ReactNode;
  /** Merged into the `<section>`'s classes. Spacing between sections is the page's to set. */
  className?: string;
}

/**
 * A marketing section of price plans: an optional heading and line, over a
 * grid of {@link (PricingTier:variable)} cells stretched to one height so their actions
 * line up.
 *
 * Holds no prices, plan names or currency. The same grid is a SaaS plan table,
 * a consulting rate card or a donation ladder.
 *
 * @example
 * ```tsx
 * <PricingGrid title="Pricing" columns={2}>
 *   <PricingTier name="Solo" price="$0" period="/month" features={['One workspace']} />
 *   <PricingTier name="Team" price="$12" period="/seat" badge="Popular" accent="tertiary" />
 * </PricingGrid>
 * ```
 */
export function PricingGrid({ ref, ...props }: PricingGridProps & RefAttributes<HTMLElement>) {
  return <SectionGrid ref={ref} slot="pricing-grid" {...props} />;
}

/**
 * The roles a tier's accent may take. The emphasis roles less `quiet`, because
 * the accent colours the price and is the natural `variant` for the tier's
 * `Button`, and `Button` omits `quiet`: inverse text on a quiet fill is not a
 * gated pair.
 */
export type PricingTierAccent = 'primary' | 'secondary' | 'tertiary';

/**
 * One tier as data, for a page that maps its plans to `PricingTier`s.
 *
 * It shares the component's name because it was public under that name before
 * the component existed: the type `PricingTier` is this record, the value
 * `PricingTier` is the component. `highlighted` and `ctaText` are the landing
 * page's own vocabulary; the component takes a `badge` and an `action` instead,
 * so that no label is decided on the caller's behalf.
 */
export interface PricingTier {
  name: string;
  price: string;
  period?: string;
  description: string;
  features: string[];
  /**
   * The tier's accent, used three ways — `Card accent`, the price, and
   * `Button variant` for the CTA. See {@link PricingTierAccent}.
   */
  accent: PricingTierAccent;
  highlighted?: boolean;
  ctaText?: string;
}

export interface PricingTierProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** The plan's name, set as the tier's `<h3>`. */
  name: ReactNode;
  /**
   * The tier's weight. Quiet by default (DESIGN.md §6); set the recommended tier `strong`, so the plan
   * the page recommends is the one heavy object in the row.
   */
  weight?: CardWeight;
  /** The price as displayed — currency and all, since only the caller knows the locale. */
  price: ReactNode;
  /** What the price is per — `/month`, `/seat`, `one-off`. Set small, in the muted ink. */
  period?: ReactNode;
  /** A line on who the plan is for. */
  description?: ReactNode;
  /** What the plan includes, one entry per line, each ticked. */
  features?: readonly ReactNode[];
  /**
   * The semantic accent for the stripe and the price. `primary` by default.
   * Pass the same role as the action `Button`'s `variant` so the tier reads as
   * one colour.
   */
  accent?: PricingTierAccent;
  /**
   * A label in the tier's header strip — `POPULAR`, `BEST VALUE`. None by
   * default: which tier is recommended, and what that is called, is the page's
   * decision.
   */
  badge?: string;
  /**
   * The call to action, pinned to the bottom of the tier below a rule — a
   * `Button`, normally in the tier's accent and full width. Omit it for a
   * tier with nothing to choose.
   */
  action?: ReactNode;
  /** Merged into the tier's classes. */
  className?: string;
}

/**
 * An accent as the classes that draw with it: the price in it, and the badge filled with it under
 * `text.inverse`. Written out, because Tailwind reads source text and a template such as `text-${accent}`
 * generates no CSS. An accent it does not know is drawn as the primary one.
 */
const ACCENT: Record<AccentToken, { text: string; fill: string }> = {
  primary: { text: 'text-accent-primary', fill: 'bg-accent-primary text-content-inverse' },
  secondary: { text: 'text-accent-secondary', fill: 'bg-accent-secondary text-content-inverse' },
  tertiary: { text: 'text-accent-tertiary', fill: 'bg-accent-tertiary text-content-inverse' },
  quiet: { text: 'text-accent-quiet', fill: 'bg-accent-quiet text-content-inverse' },
  info: { text: 'text-intent-info', fill: 'bg-intent-info text-content-inverse' },
  success: { text: 'text-intent-success', fill: 'bg-intent-success text-content-inverse' },
  warning: { text: 'text-intent-warning', fill: 'bg-intent-warning text-content-inverse' },
  danger: { text: 'text-intent-danger', fill: 'bg-intent-danger text-content-inverse' },
};

/**
 * One plan in a {@link PricingGrid}: name, price, a line about it, a ticked
 * feature list, and an action pinned to the bottom.
 *
 * A `Card` panel in a column, so the action sits on the tier's floor however
 * long its list is, and tiers of different lengths in one row keep their
 * actions level. Holds no labels of its own: the badge, the action's text and
 * whether there is one at all come from the caller.
 *
 * @example
 * ```tsx
 * <PricingTier
 *   name="Team"
 *   price="$12"
 *   period="/seat"
 *   description="For a team that ships together."
 *   features={['Shared workspaces', 'Audit log']}
 *   accent="tertiary"
 *   badge="Popular"
 *   action={<Button variant="tertiary" className="w-full justify-center">Start</Button>}
 * />
 * ```
 */
export function PricingTier(
  { ref, name, price, period, description, features, accent = 'primary', badge, action, className, ...props }: PricingTierProps & RefAttributes<HTMLDivElement>,
) {
  const drawn = ACCENT[accent] ?? ACCENT.primary;
  return (
    <Card
      ref={ref}
      variant="panel"
      accent={accent}
      data-slot="pricing-tier"
      {...props}
      className={cn('relative flex flex-col justify-between', className)}
    >
      {badge ? (
        // Hung on the card's top edge rather than set in its flow: in flow it
        // pushes this tier's name, price and list below its neighbours'.
        <span data-slot="pricing-tier-badge" className={cn('absolute -top-3 left-4 inline-block px-2 py-[0.15rem] type-status text-content-inverse', drawn.fill)}>
          {badge}
        </span>
      ) : null}
      <div data-slot="pricing-tier-body">
        <h3 className="mb-2 type-heading-4 text-content-primary">{name}</h3>
        <div data-slot="pricing-tier-price" className="mb-4">
          <span className={cn('type-stat', drawn.text)}>{price}</span>
          {period ? <span className="type-note text-content-muted">{period}</span> : null}
        </div>
        {description ? <p className="mb-6 type-note text-content-primary opacity-80 high-contrast:opacity-100">{description}</p> : null}
        {features && features.length > 0 ? (
          <ul data-slot="pricing-tier-features" className="m-0 mb-6 list-none p-0">
            {features.map((item, i) => (
              <li key={typeof item === 'string' ? item : i} className="mb-[0.6rem] flex items-start gap-2 type-note text-content-primary opacity-90 high-contrast:opacity-100">
                <CheckIcon size="sm" className="mt-[2px] shrink-0 text-intent-success" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {action ? (
        <div data-slot="pricing-tier-action" className="mt-auto border-t border-edge-strong pt-4">
          {action}
        </div>
      ) : null}
    </Card>
  );
}
