import type { ReactNode, HTMLAttributes } from 'react';
import { cn } from '../lib/recipe';

export interface PageTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
  subtitle?: string;
  /**
   * Draw the title in a double-ruled box and not over a line. For a page whose headline is its one
   * heavy object: see `docs/edge-hierarchy.md`.
   */
  framed?: boolean;
  className?: string;
}

export function PageTitle({
  children,
  subtitle,
  framed = false,
  className = '',
  ...props
}: PageTitleProps) {
  const baseClasses = cn(
    'inline-block max-w-full text-balance wrap-break-word type-heading-1 text-content-primary',
    framed ? 'border-4 border-double border-[var(--ds-border-strong)] px-6 py-4' : 'border-b-2 border-[var(--ds-border-strong)] py-2',
  );

  return (
    <div data-slot="page-title" className="mb-8">
      <h1 className={cn(baseClasses, className)} {...props}>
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
