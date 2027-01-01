import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { Card, cn } from '@umbound/design-system';
import type { AccentToken, CardWeight } from '@umbound/design-system';
import { SectionGrid } from './SectionGrid';
import type { SectionAlign, SectionColumns } from './SectionGrid';

export type { SectionAlign, SectionColumns };

export interface FeatureGridProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'className'> {
  /**
   * The section's heading, rendered as its `<h2>`. When present the section is
   * named by it, so it becomes a landmark a screen reader can list.
   */
  title?: ReactNode;
  /** A line under the heading — what the features add up to. */
  description?: ReactNode;
  /**
   * How many columns at desktop widths: `2`, `3` (the default) or `4`. Below
   * `md` the grid is always one column, so a phone never gets three cramped
   * cards side by side.
   */
  columns?: SectionColumns;
  /** Where the heading block sits — `center` (the default) or `start`. */
  align?: SectionAlign;
  /** The cells — normally `Feature`s. */
  children?: ReactNode;
  /** Merged into the `<section>`'s classes. Spacing between sections is the page's to set. */
  className?: string;
}

/**
 * A marketing section of features: an optional heading and line, over a grid
 * of {@link Feature} cells.
 *
 * A layout, not content. It holds no copy, no icons and no product name — the
 * page passes all of them — so the same section is a product's feature list, a
 * project's principles, or a service's "how it works".
 *
 * The grid is one column below `md` and `columns` wide above it. Vertical
 * margin is `my-12`, which collapses with a neighbouring section's, so a page
 * of sections stacked in a column spaces itself.
 *
 * @example
 * ```tsx
 * <FeatureGrid title="Built for control" columns={3}>
 *   <Feature title="Sync" icon={<CpuIcon />} accent="primary">
 *     Changes land everywhere at once.
 *   </Feature>
 * </FeatureGrid>
 * ```
 */
export function FeatureGrid({ ref, ...props }: FeatureGridProps & RefAttributes<HTMLElement>) {
  return <SectionGrid ref={ref} slot="feature-grid" {...props} />;
}

export interface FeatureProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** The feature's name, set as the cell's `<h3>` in the accent. */
  title: string;
  /**
   * A decorative icon above the text.
   * Coloured by `accent`, and hidden from assistive technology: the title
   * already names the feature.
   */
  icon?: ReactNode;
  /** The semantic accent for the stripe, the title and the icon. None by default. */
  accent?: AccentToken;
  /** The panel's weight. Quiet by default (DESIGN.md §6); a feature grid is rarely the page's one strong object. */
  weight?: CardWeight;
  /** The description — a sentence or two. */
  children?: ReactNode;
  /** Merged into the cell's classes. */
  className?: string;
}

/**
 * An accent as the class that colours text with it. Written out, because Tailwind reads source text and a
 * template such as `text-${accent}` generates no CSS. An accent it does not know is drawn as the primary one.
 */
const ACCENT_TEXT: Record<AccentToken, string> = {
  primary: 'text-accent-primary',
  secondary: 'text-accent-secondary',
  tertiary: 'text-accent-tertiary',
  quiet: 'text-accent-quiet',
  info: 'text-intent-info',
  success: 'text-intent-success',
  warning: 'text-intent-warning',
  danger: 'text-intent-danger',
};

/**
 * One cell of a {@link FeatureGrid}: a titled `Card` panel with an optional
 * icon and a short description.
 *
 * The accent is the whole colour budget — the panel's stripe, its title and
 * the icon all take it — so choose it by role, and let neighbouring cells
 * differ to tell them apart.
 *
 * @example
 * ```tsx
 * <Feature title="Backups" icon={<ShieldIcon />} accent="secondary">
 *   Written on a schedule, restored in one step.
 * </Feature>
 * ```
 */
export function Feature(
  { ref, title, icon, accent, children, className, ...props }: FeatureProps & RefAttributes<HTMLDivElement>,
) {
  return (
    <Card
      ref={ref}
      variant="panel"
      accent={accent}
      title={title}
      data-slot="feature"
      {...props}
      className={className}
    >
      <div data-slot="feature-body" className="mt-2">
        {icon ? (
          <span
            data-slot="feature-icon"
            aria-hidden="true"
            className={cn('block', accent ? (ACCENT_TEXT[accent] ?? ACCENT_TEXT.primary) : undefined)}
          >
            {icon}
          </span>
        ) : null}
        {children ? (
          <div data-slot="feature-description" className="mt-3 type-body text-content-primary opacity-90 high-contrast:opacity-100">
            {children}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
