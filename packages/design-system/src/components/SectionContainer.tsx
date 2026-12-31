import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/recipe';

export interface SectionContainerProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'className'> {
  /** What the column holds. */
  children: ReactNode;
  /** Added to the section. A `max-w-*` here wins over its own. */
  className?: string;
}

/**
 * A `section` held to a readable width and centred, with a gutter on narrow screens. It draws
 * nothing of its own.
 */
export const SectionContainer = forwardRef<HTMLElement, SectionContainerProps>(function SectionContainer(
  { children, className = '', ...props },
  ref,
) {
  return (
    /*
     * `cn()`, not a template. Appending the caller's `className` to a template
     * string does nothing when the two conflict: Tailwind resolves
     * `max-w-3xl` against `max-w-7xl` by CSS source order, not by the order the
     * classes appear in the attribute. `cn()` merges, so the caller wins.
     */
    <section
      ref={ref}
      {...props}
      data-slot="section-container"
      className={cn('mx-auto max-w-3xl px-4 sm:px-6 xl:max-w-5xl xl:px-0', className)}
    >
      {children}
    </section>
  );
});
