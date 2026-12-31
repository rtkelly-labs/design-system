import { forwardRef } from 'react';
import type { Ref } from 'react';
import type { ReactNode, MouseEventHandler } from 'react';
import type { AccentToken } from '../lib/theme';
import { cn } from '../lib/recipe';
import { accentFillClass } from '../lib/accentClasses';


export interface TagProps {
  /** Tag text string or custom element. */
  text: string;
  /** Optional custom URL href. If provided, renders as an `<a>` anchor tag. */
  href?: string;
  /** Background accent role. Defaults to `secondary`. */
  accent?: AccentToken;
  /** Called when the tag is pressed. Without an `href` it makes the tag a `<button>`, so the keyboard can press it too. */
  onClick?: MouseEventHandler<HTMLElement>;
  /** Optional custom CSS classes. */
  className?: string;
  /** Prefix character, defaults to '#'. */
  prefix?: string;
  children?: ReactNode;
}

export const Tag = forwardRef<HTMLAnchorElement | HTMLButtonElement | HTMLSpanElement, TagProps>(function Tag(
  { text, href, accent = 'secondary', onClick, className = '', prefix = '#' },
  ref,
) {
  const baseClasses =
    'inline-block wrap-break-word type-label border border-edge-default px-2 py-1 transition-all';
  const accentClass = accentFillClass(accent, 'secondary');
  const combinedClasses = cn(baseClasses, accentClass, className);
  const label = text.startsWith(prefix) ? text : `${prefix}${text.split(' ').join('-')}`;

  if (href) {
    return (
      <a data-slot="tag" ref={ref as Ref<HTMLAnchorElement>} href={href} className={cn('large-targets:min-h-11 large-targets:min-w-11 large-targets:content-center large-targets:text-center', combinedClasses)} onClick={onClick}>
        {label}
      </a>
    );
  }

  if (onClick) {
    return (
      <button type="button" data-slot="tag" ref={ref as Ref<HTMLButtonElement>} className={cn('cursor-pointer', combinedClasses)} onClick={onClick}>
        {label}
      </button>
    );
  }

  return (
    <span data-slot="tag" ref={ref as Ref<HTMLSpanElement>} className={combinedClasses}>
      {label}
    </span>
  );
});
