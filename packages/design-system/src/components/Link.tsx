import { forwardRef } from 'react';
import type { ReactNode } from 'react';
import { ArrowUpRightIcon } from '../icons';
import { opensNewTab } from '../lib/links';
import { recipe } from '../lib/recipe';
import { SiteLink } from './LinkProvider';
import type { LinkComponentProps } from './LinkProvider';
import { link as linkMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

export interface LinkProps extends LinkComponentProps {
  /** Where it goes. An internal one is handled by the app's router, through `LinkProvider`. */
  href: string;
  /** The words, as part of the sentence they are in. */
  children: ReactNode;
  /**
   * Draw an arrow after a link that opens a new tab, and tell a screen reader so. Default `true`.
   * Turn it off where the text around the link already says it.
   */
  externalMark?: boolean;
  /** Merged into the link's own classes. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'link'>;
}

// `InlineAction`'s accent drawing, so a link and an action in one row match. It names no type: the
// size, weight and typeface are those of the text it is in.
// A minimum size does nothing to an inline box, so Large targets raises only a link laid out by
// itself, in a flex row or a grid. One in a sentence keeps the size of its line (WCAG 2.5.5).
const link = recipe({
  base:
    'text-accent-primary underline decoration-1 underline-offset-2 hover:decoration-2 '
    + 'large-targets:min-h-11 large-targets:min-w-11 large-targets:content-center',
});

/**
 * A text link outside `Prose`: in a form, a note, a table cell or a panel's footer.
 *
 * It takes the type of the text around it and is always underlined, so it is not told apart by
 * colour alone. It goes through `LinkProvider`, and is `aria-current="page"` when the provider says
 * it is the current page.
 *
 * Inside `Prose` a plain `<a>` is already styled. For something that acts on this page and does not
 * navigate, use `InlineAction`. For the main thing to do on a screen, use `Button` with an `href`.
 *
 * ```tsx
 * <p>No account yet? <Link href="/create-account">Create one</Link></p>
 * ```
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, children, externalMark = true, className, labels, ...props },
  ref,
) {
  const messages = withLabels(linkMessages, labels);
  return (
    <SiteLink ref={ref} href={href} data-slot="link" {...props} className={link({ class: className })}>
      {children}
      {externalMark && opensNewTab(href, props.target) ? (
        // A line cannot break before a soft hyphen, nor after this one, so the arrow stays with the last
        // word. It has no width, where a space would carry the underline on.
        <span className="whitespace-nowrap">
          <span aria-hidden="true">{'\u00ad'}</span>
          <ArrowUpRightIcon className="ms-[0.1em] size-[0.9em] align-[-0.1em]" />
          <span className="sr-only"> {messages.newTab}</span>
        </span>
      ) : null}
    </SiteLink>
  );
});

Link.displayName = 'Link';
