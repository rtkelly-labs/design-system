'use client';

import { useCallback, useMemo } from 'react';
import type { HTMLAttributes, MouseEvent, ReactNode, RefAttributes } from 'react';
import { CheckIcon, LinkIcon } from '../../icons';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { childrenToText, slugify } from '../../lib/slug';
import { HEADING_EMPHASIS, accentVar } from '../../lib/theme';
import type { AccentToken } from '../../lib/theme';
import { cn } from '../../lib/recipe';
import { useMessages } from '../LocaleProvider';
import { anchorHeading as anchorHeadingMessages } from '../../messages/en/shell';
import type { Labels } from '../../messages/messages';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface AnchorHeadingProps
  extends Omit<HTMLAttributes<HTMLHeadingElement>, 'id'> {
  /** Heading level, `1` to `6`. Picks the tag, and the default `emphasis`. */
  level: HeadingLevel;
  /** The heading. Without an `id`, the anchor is made from its text. */
  children: ReactNode;
  /**
   * Explicit anchor id. Prefer passing this — build-time sluggers
   * (`rehype-slug`) deduplicate repeated headings across the whole document,
   * which a per-heading component cannot see. Omit it only for one-off headings
   * outside a compiled MDX page.
   */
  id?: string;
  /** Hide the copy-link affordance (e.g. a page title that is not a section). */
  anchor?: boolean;
  /**
   * Emphasis of the anchor affordance. Defaults to the level's place in
   * {@link HEADING_EMPHASIS}, so colour hierarchy tracks document hierarchy
   * without every heading restating it.
   */
  emphasis?: AccentToken;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'anchorHeading'>;
  /** Added to the heading element. */
  className?: string;
}

/**
 * A section heading that owns its own anchor.
 *
 * Every heading gets a stable `#slug` id so any section is directly linkable,
 * and the trailing affordance copies the *absolute* url including that hash —
 * the thing people actually want to paste into a ticket or a chat. Clicking
 * also updates `location.hash` via `history.replaceState`, so the address bar
 * agrees with what was copied without pushing a history entry per click.
 *
 * `scroll-margin-top` is applied through the `docs-anchor-heading` class in
 * `prose.css` rather than inline, so a sticky header can retune the offset by
 * setting `--docs-header-height` without this component re-rendering.
 */
export function AnchorHeading({
  ref,
  level,
  children,
  id,
  anchor = true,
  emphasis,
  className = '',
  labels,
  ...rest
}: AnchorHeadingProps & RefAttributes<HTMLHeadingElement>) {
  const messages = useMessages('anchorHeading', anchorHeadingMessages, labels);
  const Tag = `h${level}` as const;
  const { copied, failed, copy } = useCopyToClipboard();

  const headingId = useMemo(
    () => id ?? slugify(childrenToText(children)),
    [id, children],
  );

  const onCopyLink = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      // Let modified clicks behave like a normal link (new tab, download, …).
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();

      const url =
        typeof window === 'undefined'
          ? `#${headingId}`
          : `${window.location.origin}${window.location.pathname}${window.location.search}#${headingId}`;

      void copy(url);

      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${headingId}`);
        // No `behavior`: the page's `scroll-behavior` decides, and prose.css turns
        // smooth scrolling off for a reader who asked for reduced motion.
        document.getElementById(headingId)?.scrollIntoView();
      }
    },
    [copy, headingId],
  );

  const color = accentVar(emphasis, HEADING_EMPHASIS[level]);

  return (
    <Tag
      ref={ref}
      data-slot="anchor-heading"
      id={headingId}
      className={cn('docs-anchor-heading group', className)}
      {...rest}
    >
      {children}
      {anchor && (
        <a
          href={`#${headingId}`}
          onClick={onCopyLink}
          // `!`, because `prose.css` is unlayered and beats a plain utility.
          className={cn(
            'docs-anchor-link type-code type-strong motion-reduce:duration-0! motion-reduce:transform-none!',
            // Large targets: 44px of press around the mark, so the heading's line keeps its height.
            'large-targets:relative large-targets:min-w-11 large-targets:justify-center large-targets:after:absolute large-targets:after:inset-x-0 large-targets:after:top-1/2 large-targets:after:h-11 large-targets:after:-translate-y-1/2',
            // The scroll can take the heading from under the pointer, and the link shows on hover.
            (copied || failed) && 'opacity-100!',
          )}
          style={{ color }}
          // Constant: the status below is the one place that says how the copy went.
          aria-label={messages.copyLink}
          title={messages.copyLink}
        >
          {copied ? (
            <>
              <CheckIcon size="sm" />
              <span>{messages.copied}</span>
            </>
          ) : failed ? (
            <>
              {/* `prose.css` hides the label in a narrow column, so the mark has to stay. */}
              <span aria-hidden="true" className="inline!">✕</span>
              <span>{messages.failed}</span>
            </>
          ) : (
            <>
              <LinkIcon size="sm" />
              <span>{messages.copy}</span>
            </>
          )}
        </a>
      )}
      {/* Inside the heading, since a sibling would take the `h2 + *` spacing from what follows. */}
      {anchor && (
        <span role="status" className="sr-only">
          {copied ? messages.copiedStatus : failed ? messages.failed : ''}
        </span>
      )}
    </Tag>
  );
}

/**
 * Factory for the `h1`–`h6` entries of an MDX component map. The compiled MDX
 * supplies `id` (from `rehype-slug`) and `children`; everything else is fixed
 * per level.
 */
export function createAnchorHeading(level: HeadingLevel) {
  const Heading = ({ children, id, ...rest }: HTMLAttributes<HTMLHeadingElement>) => (
    <AnchorHeading level={level} id={id} {...rest}>
      {children}
    </AnchorHeading>
  );
  Heading.displayName = `AnchorHeading${level}`;
  return Heading;
}
