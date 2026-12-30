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
    'text-3xl font-display font-bold leading-tight tracking-tight text-[var(--ds-text-primary)] uppercase text-balance sm:text-4xl md:text-5xl inline-block',
    framed ? 'border-4 border-double border-[var(--ds-border-strong)] px-6 py-4' : 'border-b-2 border-[var(--ds-border-strong)] py-2',
  );

  return (
    <div data-slot="page-title" className="mb-8">
      <h1 className={cn(baseClasses, className)} {...props}>
        {children}
      </h1>
      {subtitle && (
        <p className="mt-2 font-sans text-sm text-accent-primary">
          {subtitle}
        </p>
      )}
    </div>
  );
}
