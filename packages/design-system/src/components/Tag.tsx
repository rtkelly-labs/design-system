import { forwardRef } from 'react';
import type { Ref } from 'react';
import type { HTMLAttributes, MouseEventHandler, ReactNode } from 'react';
import { cn } from '../lib/recipe';

export interface TagProps extends Omit<HTMLAttributes<HTMLElement>, 'prefix'> {
  /** Tag text string or custom element. */
  text: string;
  /** Optional custom URL href. If provided, renders as an `<a>` anchor tag. */
  href?: string;
  /** Called when the tag is pressed. Without an `href` it makes the tag a `<button>`, so the keyboard can press it too. */
  onClick?: MouseEventHandler<HTMLElement>;
  /** Prefix character, defaults to '#'. */
  prefix?: string;
  /** Not drawn. The label is `text`. */
  children?: ReactNode;
}

/** A topic or a label. Always quiet (DESIGN.md §6): for a mark that carries a status, use `Badge`. */
export const Tag = forwardRef<HTMLAnchorElement | HTMLButtonElement | HTMLSpanElement, TagProps>(function Tag(
  { text, href, onClick, className, prefix = '#', ...props },
  ref,
) {
  const baseClasses =
    'inline-block wrap-break-word type-label border border-edge-default bg-surface-sunken text-content-secondary px-2 py-1 transition-all';
  const hoverClasses = (href || onClick) && 'hover:bg-surface-raised hover:text-content-primary';
  const combinedClasses = cn(baseClasses, hoverClasses, className);
  const label = text.startsWith(prefix) ? text : `${prefix}${text.split(' ').join('-')}`;

  if (href) {
    return (
      <a data-slot="tag" ref={ref as Ref<HTMLAnchorElement>} href={href} className={cn('large-targets:min-h-11 large-targets:min-w-11 large-targets:content-center large-targets:text-center', combinedClasses)} onClick={onClick} {...props}>
        {label}
      </a>
    );
  }

  if (onClick) {
    return (
      <button type="button" data-slot="tag" ref={ref as Ref<HTMLButtonElement>} className={cn('cursor-pointer', combinedClasses)} onClick={onClick} {...props}>
        {label}
      </button>
    );
  }

  return (
    <span data-slot="tag" ref={ref as Ref<HTMLSpanElement>} className={combinedClasses} {...props}>
      {label}
    </span>
  );
});
