import { Fragment, forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { DocsLink } from './DocsLinkProvider';
import { cn } from '../../lib/recipe';
import { breadcrumbs as breadcrumbsMessages } from '../../messages/en/shell';
import { withLabels } from '../../messages/messages';
import type { Labels } from '../../messages/messages';

export interface Crumb {
  label: string;
  /** Omit on the final crumb, or for grouping segments with no index page. */
  href?: string;
}

export interface BreadcrumbsProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'className'> {
  /** The trail from the root down. The last one is the current page, and is never a link. */
  items: readonly Crumb[];
  /** Separator glyph between crumbs. */
  separator?: string;
  /** Added to the `nav`. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'breadcrumbs'>;
}

/**
 * Path trail for nested documentation.
 *
 * The last crumb is always rendered as plain text and marked `aria-current`
 * even when it carries an `href` — self-links read as navigation to assistive
 * tech but go nowhere.
 */
export const Breadcrumbs = forwardRef<HTMLElement, BreadcrumbsProps>(function Breadcrumbs(
  { items, separator = '/', className = '', 'aria-label': ariaLabel, labels, ...props },
  ref,
) {
  if (items.length === 0) return null;
  const messages = withLabels(breadcrumbsMessages, labels);

  return (
    <nav ref={ref} {...props} data-slot="breadcrumbs" className={cn('not-prose', className)} aria-label={ariaLabel ?? messages.label}>
      <ol className="docs-breadcrumbs-list type-note">
        {items.map((crumb, index) => {
          const isLast = index === items.length - 1;

          return (
            <Fragment key={`${crumb.label}-${index}`}>
              <li>
                {crumb.href && !isLast ? (
                  <DocsLink href={crumb.href} className="docs-breadcrumbs-link">
                    {crumb.label}
                  </DocsLink>
                ) : (
                  <span
                    className="docs-breadcrumbs-current type-strong"
                    {...(isLast ? { 'aria-current': 'page' as const } : {})}
                  >
                    {crumb.label}
                  </span>
                )}
              </li>
              {!isLast && (
                <li aria-hidden="true" className="docs-breadcrumbs-sep">
                  {separator}
                </li>
              )}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
});
