import type { ReactNode, HTMLAttributes, RefAttributes } from 'react';
import { cn } from '../lib/recipe';

export interface PageTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  /** The title. It is the page’s `h1`, so use one to a page. */
  children: ReactNode;
  /** A line under the title, in the primary accent. */
  subtitle?: string;
  /**
   * Draw the title in a double-ruled box and not over a line. For a page whose headline is its one
   * heavy object (DESIGN.md §6).
   */
  framed?: boolean;
  /** Added to the `h1`, not to the block around it. */
  className?: string;
}

/**
 * The one `h1` of a page: ruled underneath, or `framed` in a double rule where the headline is the
 * page’s one heavy object. For a heading inside a page use `AnchorHeading` or a type role.
 */
export function PageTitle({
  ref,
  children,
  subtitle,
  framed = false,
  className = '',
  ...props
}: PageTitleProps & RefAttributes<HTMLHeadingElement>) {
  const baseClasses = cn(
    'inline-block max-w-full text-balance wrap-break-word type-heading-1 text-content-primary',
    framed ? 'border-4 border-double border-[var(--ds-border-strong)] px-6 py-4' : 'border-b-2 border-[var(--ds-border-strong)] py-2',
  );

  return (
    <div data-slot="page-title" className="mb-8">
      <h1 ref={ref} className={cn(baseClasses, className)} {...props}>
        {children}
      </h1>
      {subtitle && (
        <p className="mt-2 type-body text-accent-primary">
          {subtitle}
        </p>
      )}
    </div>
  );
}
