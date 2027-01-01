import { useId } from 'react';
import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { cn } from '@umbound/design-system';
import type { SectionAlign } from './SectionGrid';

/** The roles a call-to-action band's offset shadow may take. */
export type CTASectionAccent = 'primary' | 'secondary' | 'tertiary';

export interface CTASectionProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children' | 'className'> {
  /** The ask, rendered as the band's `<h2>` — and the name of the section. */
  title: ReactNode;
  /** A sentence under the ask: what happens next, what it costs. */
  children?: ReactNode;
  /** The buttons — normally one primary action and at most one alternative. */
  actions?: ReactNode;
  /** The role of the band's offset shadow. `primary` by default. */
  accent?: CTASectionAccent;
  /** Where the text and actions sit — `center` (the default) or `start`. */
  align?: SectionAlign;
  /** Merged into the `<section>`'s classes. */
  className?: string;
}

// The offset shadow is the strong drawing, behind `strong:` (DESIGN.md §6): a band that is
// the page's one ask writes `data-weight="strong"` and lifts.
const ACCENT: Record<NonNullable<CTASectionProps['accent']>, string> = {
  primary: 'strong:shadow-hard-accent-primary',
  secondary: 'strong:shadow-hard-accent-secondary',
  tertiary: 'strong:shadow-hard-accent-tertiary',
};
const ALIGN: Record<SectionAlign, { root: string; body?: string; actions: string }> = {
  center: { root: 'text-center', body: 'mx-auto', actions: 'justify-center' },
  start: { root: 'text-left', actions: 'justify-start' },
};

/**
 * A closing call to action: a bordered band with the ask, a line under it and
 * the buttons, set apart from the sections around it by its frame — and, drawn strong, by a
 * hard offset shadow.
 *
 * It holds no copy and no buttons of its own — `Start free`, `Read the docs`
 * and `Book a call` are the page's words — so the same band ends a product
 * page, sits between two sections of a project site, or closes a post.
 *
 * @example
 * ```tsx
 * <CTASection
 *   title="Ready when you are"
 *   actions={<Button href="/start" variant="primary">Start</Button>}
 * >
 *   No card required.
 * </CTASection>
 * ```
 */
export function CTASection(
  { ref, title, children, actions, accent = 'primary', align = 'center', className, ...props }: CTASectionProps & RefAttributes<HTMLElement>,
) {
  const titleId = useId();

  return (
    <section
      ref={ref}
      data-slot="cta-section"
      aria-labelledby={titleId}
      {...props}
      className={cn(
        'my-12 border-4 border-edge-default strong:border-edge-strong bg-surface-raised px-6 py-12 md:px-12',
        ACCENT[accent],
        ALIGN[align]?.root,
        className,
      )}
    >
      <h2 id={titleId} className="type-heading-2 text-content-primary">
        {title}
      </h2>
      {children ? (
        <div data-slot="cta-section-body" className={cn('mt-4 max-w-2xl text-balance type-body text-content-secondary', ALIGN[align]?.body)}>
          {children}
        </div>
      ) : null}
      {actions ? (
        <div data-slot="cta-section-actions" className={cn('mt-8 flex flex-wrap gap-4', ALIGN[align]?.actions)}>
          {actions}
        </div>
      ) : null}
    </section>
  );
}
