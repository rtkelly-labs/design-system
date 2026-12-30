import { ArrowLeftIcon, ArrowRightIcon } from '../../icons';
import { DocsLink } from './DocsLinkProvider';
import { cn } from '../../lib/recipe';

export interface DocPagerTarget {
  label: string;
  href: string;
}

export interface DocPagerProps {
  prev?: DocPagerTarget;
  next?: DocPagerTarget;
  className?: string;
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
export function DocPager({ prev, next, className = '' }: DocPagerProps) {
  if (!prev && !next) return null;

  return (
    <nav data-slot="doc-pager" className={cn('not-prose docs-pager print:hidden', className)} aria-label="Page navigation">
      {prev ? (
        <DocsLink href={prev.href} className="docs-pager-link" rel="prev">
          <span className="docs-pager-dir type-label">
            <ArrowLeftIcon /> Previous
          </span>
          <span className="docs-pager-label wrap-anywhere type-heading-4">{prev.label}</span>
        </DocsLink>
      ) : (
        <span aria-hidden="true" />
      )}

      {next ? (
        <DocsLink href={next.href} className="docs-pager-link docs-pager-next" rel="next">
          <span className="docs-pager-dir type-label">
            Next <ArrowRightIcon />
          </span>
          <span className="docs-pager-label wrap-anywhere type-heading-4">{next.label}</span>
        </DocsLink>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  );
}
