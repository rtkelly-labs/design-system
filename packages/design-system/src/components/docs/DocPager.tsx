import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { ArrowLeftIcon, ArrowRightIcon } from '../../icons';
import { DocsLink } from './DocsLinkProvider';
import { cn } from '../../lib/recipe';
import { docPager as docPagerMessages } from '../../messages/en/shell';
import { withLabels } from '../../messages/messages';
import type { Labels } from '../../messages/messages';

export interface DocPagerTarget {
  label: string;
  href: string;
}

export interface DocPagerProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The page before this one. Left out, its half stays empty. */
  prev?: DocPagerTarget;
  /** The page after this one. Left out, its half stays empty. */
  next?: DocPagerTarget;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'docPager'>;
}

/**
 * Titled previous/next navigation for the foot of a documentation page.
 *
 * Distinct from {@link Pagination}, which counts numbered pages (`3 / 12`)
 * for list views. Readers moving through docs sequentially need the *name* of
 * the adjacent page, not its index.
 *
 * Renders an empty spacer when only one side exists so `next` stays
 * right-aligned on a page with no predecessor.
 */
export const DocPager = forwardRef<HTMLElement, DocPagerProps>(function DocPager({ prev, next, className, labels, ...props }, ref) {
  if (!prev && !next) return null;
  const messages = withLabels(docPagerMessages, labels);

  return (
    <nav data-slot="doc-pager" ref={ref} className={cn('not-prose docs-pager print:hidden', className)} aria-label={messages.label} {...props}>
      {prev ? (
        <DocsLink href={prev.href} className="docs-pager-link" rel="prev">
          <span className="docs-pager-dir type-label">
            <ArrowLeftIcon /> {messages.previous}
          </span>
          <span className="wrap-anywhere type-heading-4">{prev.label}</span>
        </DocsLink>
      ) : (
        <span aria-hidden="true" />
      )}

      {next ? (
        <DocsLink href={next.href} className="docs-pager-link docs-pager-next" rel="next">
          <span className="docs-pager-dir type-label">
            {messages.next} <ArrowRightIcon />
          </span>
          <span className="wrap-anywhere type-heading-4">{next.label}</span>
        </DocsLink>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  );
});
